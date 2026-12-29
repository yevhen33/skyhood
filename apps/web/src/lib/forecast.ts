// Open-Meteo's answer as the app shows it. Also used by the Vercel function api/city-preview.ts.
import type { DailyForecast, Forecast, ForecastResponse, HourlyForecast } from '../api/types.js';
import { hoursForDate } from './hourly.js';
import { precipitationKind } from './precipitation.js';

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
