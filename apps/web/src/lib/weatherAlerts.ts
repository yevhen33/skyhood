// Which dangers of the next hours are worth a push warning (#74). Dependency-free apart from the
// limits: used by api/push-check.ts. Climates differ, so apart from storms and rain a danger also has
// to stand out from the last days of the same city.
import { STRONG_GUSTS, WET_PROBABILITY } from './weatherLimits.js';

/** The most dangerous first. */
export const ALERT_KINDS = ['storm', 'wind', 'heat', 'frost', 'rain'] as const;
export type AlertKind = (typeof ALERT_KINDS)[number];

const HOUR = 3600;
const HOURS_AHEAD = 12;
const DAY_HOURS = 24;

export const HEAT = 32;
const HEAT_ABOVE_USUAL = 4;
const HARD_FROST = -15;
const HARD_FROST_BELOW_USUAL = 5;
/** Frost is news again after this many days without it. */
const DAYS_WITHOUT_FROST = 7;
/**
 * A first frost is still news this many hours after it began: the warning may have waited for the end
 * of the quiet hours. Fewer than 8: told 12 hours ahead, it can be sent again after 20 hours.
 */
const FROST_NEWS_HOURS = 7;
const GUSTS_TIMES_USUAL = 1.3;
/** Less in an hour is a few drops, mm. */
const NOTICEABLE_RAIN = 0.5;
/** Rain that starts later than this before a storm belongs to it. */
const RAIN_BEFORE_STORM_HOURS = 3;

/**
 * As Open-Meteo gives it, starting days before now: hours in a row, times in Unix seconds, metric
 * units. Everything but the temperature is about the hour that ends at `time`.
 */
export interface AlertForecast {
  time: number[];
  temperature: (number | null)[];
  weatherCode: (number | null)[];
  precipitationProbability: (number | null)[];
  precipitation: (number | null)[];
  gusts: (number | null)[];
}

export interface WeatherAlert {
  kind: AlertKind;
  /** The hour it starts, Unix seconds; null when it's already here. */
  startsAt: number | null;
  /** °C for heat and frost, m/s for wind. */
  value: number | null;
  /** The first frost after a time without it. */
  isFirst: boolean;
}

const known = (values: (number | null)[]): number[] => values.filter(value => value !== null);

function median(values: number[]): number | null {
  const sorted = values.toSorted((one, two) => one - two);
  return sorted[Math.floor(sorted.length / 2)] ?? null;
}

/** The usual extreme of a day, from the whole days before now. */
function usual(past: (number | null)[], extreme: (...values: number[]) => number): number | null {
  const days: number[] = [];
  for (let end = past.length; end >= DAY_HOURS; end -= DAY_HOURS) {
    const day = known(past.slice(end - DAY_HOURS, end));
    if (day.length > 0) days.push(extreme(...day));
  }
  return median(days);
}

const isStorm = (code: number | null) => code !== null && code >= 95;
const isRain = (code: number | null) =>
  code !== null && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || isStorm(code));

/** `now` is in Unix seconds. */
export function findAlerts(forecast: AlertForecast, now: number): WeatherAlert[] {
  const from = forecast.time.findIndex(time => time + HOUR > now);
  if (from < 0) return [];
  const ahead = <T>(values: T[]): T[] => values.slice(from, from + HOURS_AHEAD);
  const past = <T>(values: T[]): T[] => values.slice(0, from);

  // An hour of ours starts at `time`, as in toForecast() of api/openMeteo.ts.
  const nextHour = <T>(values: T[]): T[] => values.slice(1);

  const times = ahead(forecast.time);
  const codes = ahead(nextHour(forecast.weatherCode));
  const chances = ahead(nextHour(forecast.precipitationProbability));
  const amounts = ahead(nextHour(forecast.precipitation));
  const alerts: WeatherAlert[] = [];

  const add = (kind: AlertKind, hour: number, value: number | null = null, isFirst = false) => {
    const startsAt = times[hour];
    if (startsAt === undefined) return;
    alerts.push({ kind, startsAt: startsAt <= now ? null : startsAt, value, isFirst });
  };

  const storm = codes.findIndex(
    (code, hour) => isStorm(code) && (chances[hour] ?? 0) >= WET_PROBABILITY
  );
  if (storm >= 0) add('storm', storm);

  const gusts = ahead(nextHour(forecast.gusts));
  const strongest = Math.max(...known(gusts));
  const usualGusts = usual(past(nextHour(forecast.gusts)), Math.max) ?? 0;
  if (strongest >= STRONG_GUSTS && strongest >= usualGusts * GUSTS_TIMES_USUAL) {
    const start = gusts.findIndex(value => value !== null && value >= STRONG_GUSTS);
    add('wind', start, strongest);
  }

  const temperatures = ahead(forecast.temperature);
  const pastTemperatures = past(forecast.temperature);
  const hottest = Math.max(...known(temperatures));
  const usualHigh = usual(pastTemperatures, Math.max);
  if (hottest >= HEAT && (usualHigh === null || hottest >= usualHigh + HEAT_ABOVE_USUAL)) {
    const start = temperatures.findIndex(value => value !== null && value >= HEAT);
    add('heat', start, hottest);
  }

  const coldest = Math.min(...known(temperatures));
  const usualLow = usual(pastTemperatures, Math.min);
  const isFrost = (value: number | null | undefined) => typeof value === 'number' && value < 0;
  let begun = 0;
  if (isFrost(temperatures[0])) {
    while (begun < FROST_NEWS_HOURS && isFrost(pastTemperatures.at(-1 - begun))) begun += 1;
  }
  const lastDays = known(
    pastTemperatures
      .slice(0, pastTemperatures.length - begun)
      .slice(-DAYS_WITHOUT_FROST * DAY_HOURS)
  );
  const isFirst = coldest < 0 && lastDays.length > 0 && lastDays.every(value => value >= 0);
  const isHard =
    coldest <= HARD_FROST && (usualLow === null || coldest <= usualLow - HARD_FROST_BELOW_USUAL);
  if (isFirst || isHard) {
    const limit = isHard ? HARD_FROST : 0;
    const start = temperatures.findIndex(value => value !== null && value <= limit);
    add('frost', start, coldest, isFirst);
  }

  // Rain that is already falling is no news.
  const isWet = (hour: number) =>
    isRain(codes[hour] ?? null) &&
    (chances[hour] ?? 0) >= WET_PROBABILITY &&
    (amounts[hour] ?? 0) >= NOTICEABLE_RAIN;
  const rain = times.findIndex((_, hour) => isWet(hour));
  if (rain > 0) add('rain', rain);

  return alerts;
}

/** What a person gets out of them. The rain of a storm needs no words of its own, an earlier one does. */
export function chooseAlerts(alerts: WeatherAlert[], kinds: readonly AlertKind[]): WeatherAlert[] {
  const chosen = alerts.filter(alert => kinds.includes(alert.kind));
  const storm = chosen.find(alert => alert.kind === 'storm');
  if (!storm) return chosen;
  const isApart = ({ startsAt }: WeatherAlert) =>
    startsAt !== null &&
    storm.startsAt !== null &&
    startsAt <= storm.startsAt - RAIN_BEFORE_STORM_HOURS * HOUR;
  return chosen.filter(alert => alert.kind !== 'rain' || isApart(alert));
}
