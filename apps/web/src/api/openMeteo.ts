import { buildUrl, fetchJson, isNetworkError, isTimeout } from './http';
import type { TemperatureUnit, Units } from '../store/unitsStore';
import { DEFAULT_LANGUAGE, type Language } from '../i18n/languages';
import { hoursForDate } from '../lib/hourly';
import { precipitationKind } from '../lib/precipitation';
import {
  AIR_QUALITY_URL,
  airQualityParams,
  cityAirQualityPath,
  cityForecastPath,
  FORECAST_DAYS,
  FORECAST_URL,
  forecastParams,
  placeUrl,
  POLLEN_FIELDS
} from '../lib/weatherUrls';
import type {
  AirQuality,
  AirQualityResponse,
  DailyForecast,
  Forecast,
  ForecastResponse,
  GeocodingResult,
  HourlyForecast,
  Place,
  PollenType
} from './types';

export const GEOCODING_SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1/search';
// Open-Meteo has no reverse geocoding; this endpoint is free and keyless for client-side use.
export const REVERSE_GEOCODE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

export const MIN_SEARCH_LENGTH = 2;

export function toPlace(result: GeocodingResult): Place {
  return {
    id: result.id,
    name: result.name,
    country: result.country,
    region: result.admin1,
    timezone: result.timezone,
    latitude: result.latitude,
    longitude: result.longitude
  };
}

export async function searchPlaces(
  query: string,
  language: Language = DEFAULT_LANGUAGE,
  signal?: AbortSignal
): Promise<Place[]> {
  const name = query.trim();
  if (name.length < MIN_SEARCH_LENGTH) return [];

  const data = await fetchJson(
    buildUrl(GEOCODING_SEARCH_URL, { name, count: 10, language, format: 'json' }),
    schemas => schemas.geocodingSearchResponseSchema,
    signal
  );
  return (data.results ?? []).map(toPlace);
}

export async function getPlaceById(
  id: number,
  language: Language = DEFAULT_LANGUAGE,
  signal?: AbortSignal
): Promise<Place> {
  const data = await fetchJson(
    placeUrl(id, language),
    schemas => schemas.geocodingResultSchema,
    signal
  );
  return toPlace(data);
}

export async function reverseGeocode(
  latitude: number,
  longitude: number,
  language: Language = DEFAULT_LANGUAGE,
  signal?: AbortSignal
): Promise<Place> {
  const data = await fetchJson(
    buildUrl(REVERSE_GEOCODE_URL, { latitude, longitude, localityLanguage: language }),
    schemas => schemas.reverseGeocodeResponseSchema,
    signal
  );
  return {
    // Empty when the service knows no name here; the UI shows "Your location" in its language.
    name: data.city || data.locality || '',
    country: data.countryName,
    region: data.principalSubdivision,
    latitude,
    longitude
  };
}

const PRESSURE_TREND_HOURS = 3;

/** Pressure change over the last 3 hours, from the hourly series (same local time zone). */
export function pressureTrend(
  hours: HourlyForecast[],
  currentTime: string,
  currentPressure: number | null
): number | null {
  if (currentPressure === null) return null;
  const currentHour = hours.findIndex(hour => hour.time.slice(0, 13) === currentTime.slice(0, 13));
  const earlier = hours[currentHour - PRESSURE_TREND_HOURS]?.pressure;
  if (currentHour < PRESSURE_TREND_HOURS || earlier === undefined || earlier === null) return null;
  return Math.round((currentPressure - earlier) * 10) / 10;
}

const METRES_PER_FOOT = 0.3048;

function visibilityInMetres(value: number | null, unit: string | undefined): number | null {
  if (value === null) return null;
  return unit === 'ft' ? value * METRES_PER_FOOT : value;
}

/**
 * The code of the hour that starts at `own`. A rain, snow or storm code tells about the hour before
 * it, a cloud or fog code about the moment itself.
 */
function codeOfHour(own: number | null, next: number | null | undefined): number | null {
  if (next === null || next === undefined) return own;
  return precipitationKind(next) || precipitationKind(own) ? next : own;
}

type DayPrecipitation = Pick<
  DailyForecast,
  'weatherCode' | 'precipitationSum' | 'precipitationProbability'
>;

const isKnown = (value: number | null): value is number => value !== null;

/**
 * A day's totals by Open-Meteo's own rules (the sum, the highest chance and code), but from our
 * hours: its totals count the last hour of the day before. Null when an hour is unknown.
 */
function dayPrecipitation(hours: HourlyForecast[]): DayPrecipitation | null {
  const codes = hours.map(hour => hour.weatherCode).filter(isKnown);
  const sums = hours.map(hour => hour.precipitation).filter(isKnown);
  const chances = hours.map(hour => hour.precipitationProbability).filter(isKnown);
  if (hours.length === 0) return null;
  if ([codes, sums, chances].some(values => values.length < hours.length)) return null;
  return {
    weatherCode: Math.max(...codes),
    precipitationSum: sums.reduce((total, value) => total + value, 0),
    precipitationProbability: Math.max(...chances)
  };
}

export function toForecast(data: ForecastResponse): Forecast {
  const { current, daily, hourly } = data;

  // Open-Meteo gives precipitation, UV and gusts for the hour that ends at `time`, the rest for `time`
  // itself. An hour of ours starts at `time`, so those come from the next entry; the very last hour
  // has none.
  const hours: HourlyForecast[] = hourly.time.map((time, i) => ({
    time,
    temperature: hourly.temperature_2m[i] ?? null,
    feelsLike: hourly.apparent_temperature[i] ?? null,
    precipitationProbability: hourly.precipitation_probability[i + 1] ?? null,
    precipitation: hourly.precipitation[i + 1] ?? null,
    weatherCode: codeOfHour(hourly.weather_code[i] ?? null, hourly.weather_code[i + 1]),
    windSpeed: hourly.wind_speed_10m[i] ?? null,
    // Unknown counts as day: a sun icon is a safer default than a moon at noon.
    isDay: (hourly.is_day[i] ?? 1) !== 0,
    pressure: hourly.pressure_msl[i] ?? null,
    uvIndex: hourly.uv_index[i + 1] ?? null,
    windGusts: hourly.wind_gusts_10m[i + 1] ?? null
  }));

  const days: DailyForecast[] = daily.time.map((date, i) => ({
    date,
    weatherCode: daily.weather_code[i] ?? null,
    tempMax: daily.temperature_2m_max[i] ?? null,
    tempMin: daily.temperature_2m_min[i] ?? null,
    feelsLikeMax: daily.apparent_temperature_max[i] ?? null,
    feelsLikeMin: daily.apparent_temperature_min[i] ?? null,
    humidityMax: daily.relative_humidity_2m_max[i] ?? null,
    humidityMin: daily.relative_humidity_2m_min[i] ?? null,
    precipitationSum: daily.precipitation_sum[i] ?? null,
    precipitationProbability: daily.precipitation_probability_max[i] ?? null,
    windSpeedMax: daily.wind_speed_10m_max[i] ?? null,
    windGustsMax: daily.wind_gusts_10m_max[i] ?? null,
    uvIndexMax: daily.uv_index_max[i] ?? null,
    sunrise: daily.sunrise[i] ?? '',
    sunset: daily.sunset[i] ?? '',
    daylightDuration: daily.daylight_duration[i] ?? null,
    ...dayPrecipitation(hoursForDate(hours, date))
  }));

  return {
    timezone: data.timezone,
    current: {
      time: current.time,
      temperature: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      weatherCode: current.weather_code,
      isDay: current.is_day !== 0,
      windSpeed: current.wind_speed_10m,
      windDirection: current.wind_direction_10m,
      precipitationProbability: current.precipitation_probability,
      pressure: current.pressure_msl,
      pressureTrend: pressureTrend(hours, current.time, current.pressure_msl),
      cloudCover: current.cloud_cover,
      visibility: visibilityInMetres(current.visibility, data.current_units?.visibility),
      windGusts: current.wind_gusts_10m,
      uvIndex: current.uv_index,
      dewPoint: current.dew_point_2m
    },
    daily: days,
    hourly: hours
  };
}

export const METRIC_UNITS: Units = {
  temperature: 'celsius',
  windSpeed: 'ms',
  precipitation: 'mm',
  pressure: 'hpa'
};

/**
 * Loads from Open-Meteo, or else from `backupPath` on our own server. Google may not ask Open-Meteo
 * (#351), and some networks block it.
 */
async function fetchWeather<T>(
  url: string,
  backupPath: string | undefined,
  pickSchema: Parameters<typeof fetchJson<T>>[1],
  signal?: AbortSignal
): Promise<T> {
  try {
    return await fetchJson(url, pickSchema, signal);
  } catch (error) {
    // Not after a timeout: nobody should wait for a second one.
    const isUnreachable = isNetworkError(error) && !isTimeout(error) && !signal?.aborted;
    if (!backupPath || !isUnreachable) throw error;
    try {
      return await fetchJson(backupPath, pickSchema, signal);
    } catch (backupError) {
      console.warn('The backup of the weather service failed', backupError);
      // What went wrong first is what the person can do something about.
      throw error;
    }
  }
}

/** A place with an id is a city someone picked; the person's own location has none. */
type WeatherPlace = Pick<Place, 'id' | 'latitude' | 'longitude'>;

export async function getForecast(
  { id, latitude, longitude }: WeatherPlace,
  days: number,
  units: Units = METRIC_UNITS,
  signal?: AbortSignal
): Promise<Forecast> {
  const data = await fetchWeather(
    buildUrl(FORECAST_URL, forecastParams(latitude, longitude, days, units)),
    id !== undefined && days === FORECAST_DAYS ? cityForecastPath(id, units) : undefined,
    schemas => schemas.forecastResponseSchema,
    signal
  );
  return toForecast(data);
}

export interface CityWeather {
  temperature: number | null;
  weatherCode: number | null;
}

/** The weather right now in several cities, in their order. */
export async function getCurrentWeather(
  places: Pick<Place, 'latitude' | 'longitude'>[],
  unit: TemperatureUnit,
  signal?: AbortSignal
): Promise<CityWeather[]> {
  const data = await fetchJson(
    buildUrl(FORECAST_URL, {
      latitude: places.map(place => place.latitude).join(','),
      longitude: places.map(place => place.longitude).join(','),
      current: 'temperature_2m,weather_code',
      temperature_unit: unit
    }),
    schemas => schemas.cityWeatherResponseSchema,
    signal
  );
  return (Array.isArray(data) ? data : [data]).map(({ current }) => ({
    temperature: current.temperature_2m,
    weatherCode: current.weather_code
  }));
}

/** Current temperatures of several places, in the same order, with a single request. */
export async function getCurrentTemperatures(
  places: Pick<Place, 'latitude' | 'longitude'>[],
  unit: TemperatureUnit,
  signal?: AbortSignal
): Promise<(number | null)[]> {
  const data = await fetchJson(
    buildUrl(FORECAST_URL, {
      latitude: places.map(place => place.latitude).join(','),
      longitude: places.map(place => place.longitude).join(','),
      current: 'temperature_2m',
      temperature_unit: unit
    }),
    schemas => schemas.cityTemperaturesResponseSchema,
    signal
  );
  return (Array.isArray(data) ? data : [data]).map(city => city.current.temperature_2m);
}

export function toAirQuality(data: AirQualityResponse): AirQuality {
  const { current, hourly } = data;
  const pollen: AirQuality['pollen'] = {};
  for (const [type, field] of Object.entries(POLLEN_FIELDS) as [
    PollenType,
    keyof typeof current
  ][]) {
    const value = current[field];
    if (typeof value === 'number') pollen[type] = value;
  }
  return {
    time: current.time,
    europeanAqi: current.european_aqi,
    usAqi: current.us_aqi,
    pm25: current.pm2_5,
    pm10: current.pm10,
    ozone: current.ozone,
    nitrogenDioxide: current.nitrogen_dioxide,
    pollen,
    hourly: hourly.time.map((time, i) => ({
      time,
      europeanAqi: hourly.european_aqi[i] ?? null,
      usAqi: hourly.us_aqi[i] ?? null
    }))
  };
}

export async function getAirQuality(
  { id, latitude, longitude }: WeatherPlace,
  signal?: AbortSignal
): Promise<AirQuality> {
  const data = await fetchWeather(
    buildUrl(AIR_QUALITY_URL, airQualityParams(latitude, longitude)),
    id === undefined ? undefined : cityAirQualityPath(id),
    schemas => schemas.airQualityResponseSchema,
    signal
  );
  return toAirQuality(data);
}
