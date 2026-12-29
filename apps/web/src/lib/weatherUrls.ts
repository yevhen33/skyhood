// What is asked of Open-Meteo, for the app and for the Vercel function api/city-preview.ts, which
// loads the same for browsers that can't reach Open-Meteo. The `.js` extensions are for the function.

export const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
export const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
export const GEOCODING_GET_URL = 'https://geocoding-api.open-meteo.com/v1/get';
/** Our own server: the same answers, for well-known cities only. */
export const CITY_WEATHER_PATH = '/api/city-preview';

export const FORECAST_DAYS = 14;

/** Longer than the service worker waits before it answers from its cache (runtimeCaching.ts). */
export const REQUEST_TIMEOUT_MS = 12_000;

const CURRENT_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'weather_code',
  'is_day',
  'wind_speed_10m',
  'wind_direction_10m',
  'precipitation_probability',
  'pressure_msl',
  'cloud_cover',
  'visibility',
  'wind_gusts_10m',
  'uv_index',
  'dew_point_2m'
].join(',');

const DAILY_FIELDS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'apparent_temperature_max',
  'apparent_temperature_min',
  'relative_humidity_2m_max',
  'relative_humidity_2m_min',
  'precipitation_sum',
  'precipitation_probability_max',
  'wind_speed_10m_max',
  'wind_gusts_10m_max',
  'uv_index_max',
  'sunrise',
  'sunset',
  'daylight_duration'
].join(',');

const HOURLY_FIELDS = [
  'temperature_2m',
  'apparent_temperature',
  'precipitation_probability',
  'precipitation',
  'weather_code',
  'wind_speed_10m',
  'is_day',
  'pressure_msl',
  'uv_index',
  'wind_gusts_10m'
].join(',');

export const POLLEN_FIELDS = {
  alder: 'alder_pollen',
  birch: 'birch_pollen',
  grass: 'grass_pollen',
  mugwort: 'mugwort_pollen',
  olive: 'olive_pollen',
  ragweed: 'ragweed_pollen'
} as const;

const AIR_QUALITY_FIELDS = [
  'european_aqi',
  'us_aqi',
  'pm2_5',
  'pm10',
  'ozone',
  'nitrogen_dioxide',
  ...Object.values(POLLEN_FIELDS)
].join(',');

/** Open-Meteo converts server-side, so the UI never does unit math. */
export interface ForecastUnits {
  temperature: string;
  windSpeed: string;
  precipitation: string;
}

type Params = Record<string, string | number>;

export function forecastParams(
  latitude: number,
  longitude: number,
  days: number,
  units: ForecastUnits
): Params {
  return {
    latitude,
    longitude,
    current: CURRENT_FIELDS,
    daily: DAILY_FIELDS,
    hourly: HOURLY_FIELDS,
    timezone: 'auto',
    forecast_days: days,
    temperature_unit: units.temperature,
    wind_speed_unit: units.windSpeed,
    precipitation_unit: units.precipitation
  };
}

export function airQualityParams(latitude: number, longitude: number): Params {
  return {
    latitude,
    longitude,
    current: AIR_QUALITY_FIELDS,
    hourly: 'european_aqi,us_aqi',
    forecast_days: 2,
    timezone: 'auto'
  };
}

/** The only spelling the function accepts: every other one would be a new entry in the cache. */
export function cityForecastPath(id: number, units: ForecastUnits): string {
  const { temperature, windSpeed, precipitation } = units;
  const params = { id: String(id), data: 'forecast', temperature, windSpeed, precipitation };
  return `${CITY_WEATHER_PATH}?${new URLSearchParams(params).toString()}`;
}

export function cityAirQualityPath(id: number): string {
  const params = { id: String(id), data: 'air-quality' };
  return `${CITY_WEATHER_PATH}?${new URLSearchParams(params).toString()}`;
}

export function buildUrl(base: string, params: Record<string, string | number | boolean>): string {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

export function placeUrl(id: number, language: string): string {
  return buildUrl(GEOCODING_GET_URL, { id, language });
}
