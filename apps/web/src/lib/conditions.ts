import { pressureTrend } from '../api/openMeteo';
import type { CurrentWeather, Forecast } from '../api/types';

/** Measured weather older than this is not the weather now. */
const MEASURED_FOR_MS = 60 * 60 * 1000;

interface Conditions {
  current: CurrentWeather;
  /** From the forecast for this hour: the measured weather is too old. */
  isForecast: boolean;
}

/** Local times of one place, so the zone doesn't matter. */
const ageOf = (measuredAt: string, localNow: string): number =>
  Date.parse(`${localNow}Z`) - Date.parse(`${measuredAt}Z`);

/**
 * The weather at the place now. A forecast kept for offline use can be a day old: then the hour from
 * the forecast stands in, without the values that only a measurement has.
 */
export function conditionsAt({ current, hourly }: Forecast, localNow: string): Conditions {
  if (ageOf(current.time, localNow) <= MEASURED_FOR_MS) return { current, isForecast: false };
  const hour = hourly.find(({ time }) => time.slice(0, 13) === localNow.slice(0, 13));
  if (!hour) return { current, isForecast: false };
  return {
    isForecast: true,
    current: {
      time: hour.time,
      temperature: hour.temperature,
      feelsLike: hour.feelsLike,
      weatherCode: hour.weatherCode,
      isDay: hour.isDay,
      windSpeed: hour.windSpeed,
      windGusts: hour.windGusts,
      precipitationProbability: hour.precipitationProbability,
      pressure: hour.pressure,
      pressureTrend: pressureTrend(hourly, hour.time, hour.pressure),
      uvIndex: hour.uvIndex,
      humidity: null,
      windDirection: null,
      cloudCover: null,
      visibility: null,
      dewPoint: null
    }
  };
}
