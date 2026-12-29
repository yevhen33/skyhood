import { buildUrl, fetchJson, isNetworkError, isTimeout } from './http';
import type { TemperatureUnit, Units } from '../store/unitsStore';
import { DEFAULT_LANGUAGE, type Language } from '../i18n/languages';
import { toForecast } from '../lib/forecast';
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
  Forecast,
  GeocodingResult,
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
