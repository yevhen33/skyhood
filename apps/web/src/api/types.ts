import type * as z from 'zod/mini';
import type {
  airQualityResponseSchema,
  forecastResponseSchema,
  geocodingResultSchema,
  geocodingSearchResponseSchema,
  reverseGeocodeResponseSchema
} from './schemas.js';

/* Raw Open-Meteo / BigDataCloud response shapes, inferred from the runtime schemas. */

export type GeocodingResult = z.infer<typeof geocodingResultSchema>;
export type GeocodingSearchResponse = z.infer<typeof geocodingSearchResponseSchema>;
export type ForecastResponse = z.infer<typeof forecastResponseSchema>;
export type ReverseGeocodeResponse = z.infer<typeof reverseGeocodeResponseSchema>;
export type AirQualityResponse = z.infer<typeof airQualityResponseSchema>;

/* Domain models used by the UI. */

export interface Place {
  id?: number;
  name: string;
  country?: string;
  region?: string;
  timezone?: string;
  latitude: number;
  longitude: number;
}

export interface CurrentWeather {
  time: string;
  temperature: number | null;
  feelsLike: number | null;
  humidity: number | null;
  weatherCode: number | null;
  isDay: boolean;
  windSpeed: number | null;
  windDirection: number | null;
  precipitationProbability: number | null;
  /** Mean sea-level pressure, hPa. */
  pressure: number | null;
  /** Change over the last 3 hours, hPa; null if unknown. */
  pressureTrend: number | null;
  cloudCover: number | null;
  /** Metres. */
  visibility: number | null;
  windGusts: number | null;
  uvIndex: number | null;
  dewPoint: number | null;
}

export interface DailyForecast {
  date: string;
  weatherCode: number | null;
  tempMax: number | null;
  tempMin: number | null;
  feelsLikeMax: number | null;
  feelsLikeMin: number | null;
  humidityMax: number | null;
  humidityMin: number | null;
  precipitationSum: number | null;
  precipitationProbability: number | null;
  windSpeedMax: number | null;
  windGustsMax: number | null;
  uvIndexMax: number | null;
  sunrise: string;
  sunset: string;
  /** Seconds of daylight. */
  daylightDuration: number | null;
}

export interface HourlyForecast {
  /**
   * Local time of the place, e.g. "2026-12-16T20:00". Precipitation, its code, UV and gusts are for the
   * hour that starts then; temperature, wind and pressure for the moment itself.
   */
  time: string;
  temperature: number | null;
  feelsLike: number | null;
  precipitationProbability: number | null;
  precipitation: number | null;
  weatherCode: number | null;
  windSpeed: number | null;
  isDay: boolean;
  pressure: number | null;
  uvIndex: number | null;
  windGusts: number | null;
}

export interface Forecast {
  timezone: string;
  current: CurrentWeather;
  daily: DailyForecast[];
  /** Every hour of every forecast day, starting at local midnight of the first day. */
  hourly: HourlyForecast[];
}

export type PollenType = 'alder' | 'birch' | 'grass' | 'mugwort' | 'olive' | 'ragweed';

export interface AirQuality {
  time: string;
  europeanAqi: number | null;
  usAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  nitrogenDioxide: number | null;
  /** Grains/m³ per pollen type; empty outside Europe, where pollen isn't modelled. */
  pollen: Partial<Record<PollenType, number>>;
  /** Today and tomorrow, in local time of the place. */
  hourly: { time: string; europeanAqi: number | null; usAqi: number | null }[];
}
