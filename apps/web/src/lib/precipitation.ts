import type { DailyForecast, HourlyForecast } from '../api/types';
import { en, type Messages } from '../i18n/messages/en';
import { addDays, formatTime } from './format';
import { describeWeatherCode } from './weatherCode';

/** From this chance on, we tell people to expect it. */
export const WET_PROBABILITY = 50;

/** Lower chances aren't shown: every day and hour would have a number. */
export const SHOWN_PROBABILITY = 20;

/** From this minute on, rain expected this hour that hasn't come is unlikely to come. */
const HOUR_ENDS_MINUTE = 45;

export type PrecipitationKind = 'rain' | 'snow' | 'storm';

export type Outlook =
  | { type: 'now'; kind: PrecipitationKind; until: string | null }
  | { type: 'soon'; kind: PrecipitationKind }
  | { type: 'starts'; kind: PrecipitationKind; at: string }
  | { type: 'dryUntil'; date: string }
  | { type: 'dry' };

export function precipitationKind(code: number | null): PrecipitationKind | null {
  switch (describeWeatherCode(code).icon) {
    case 'drizzle':
    case 'rain':
      return 'rain';
    case 'snow':
      return 'snow';
    case 'thunderstorm':
      return 'storm';
    default:
      return null;
  }
}

export function isWetHour(hour: HourlyForecast): boolean {
  return (hour.precipitationProbability ?? 0) >= WET_PROBABILITY;
}

/** What falls in these hours: a storm outranks snow, and snow outranks rain. */
export function kindOf(hours: HourlyForecast[]): PrecipitationKind {
  const kinds = new Set(hours.map(hour => precipitationKind(hour.weatherCode)));
  if (kinds.has('storm')) return 'storm';
  return kinds.has('snow') ? 'snow' : 'rain';
}

/** The hour that stands for them all: the first one with what falls in them, or just the first. */
export function mainHour(first: HourlyForecast, ...others: HourlyForecast[]): HourlyForecast {
  const hours = [first, ...others];
  const kind = kindOf(hours);
  return hours.find(hour => precipitationKind(hour.weatherCode) === kind) ?? first;
}

/**
 * It's dry, and the current hour is nearly over: its rain has probably missed us, unless the next
 * hour is wet too. `hours` starts with the current hour.
 */
export function hasRainMissed(
  currentCode: number | null,
  hours: HourlyForecast[],
  localNow: string
): boolean {
  const next = hours[1];
  return (
    precipitationKind(currentCode) === null &&
    Number(localNow.slice(14, 16)) >= HOUR_ENDS_MINUTE &&
    !(next && isWetHour(next))
  );
}

/**
 * The next change between dry and wet weather.
 * `hours` starts with the current hour, `days` with today. `localNow` is the place's date and time.
 */
export function precipitationOutlook(
  currentCode: number | null,
  hours: HourlyForecast[],
  days: DailyForecast[],
  localNow: string
): Outlook {
  const kindNow = precipitationKind(currentCode);
  const later = hours.slice(1);
  if (kindNow) {
    return {
      type: 'now',
      kind: kindNow,
      until: later.find(hour => !isWetHour(hour))?.time ?? null
    };
  }

  // Dry so far, but expected before the hour is over: a start time would already have passed.
  const [thisHour] = hours;
  if (thisHour && isWetHour(thisHour) && !hasRainMissed(currentCode, hours, localNow)) {
    return { type: 'soon', kind: kindOf([thisHour]) };
  }

  const start = later.findIndex(isWetHour);
  const first = later[start];
  if (first) return { type: 'starts', kind: kindOf(later.slice(start, start + 3)), at: first.time };

  const wetDay = days.slice(1).find(day => (day.precipitationProbability ?? 0) >= WET_PROBABILITY);
  return wetDay ? { type: 'dryUntil', date: wetDay.date } : { type: 'dry' };
}

/** "Rain from 21:00", "No rain or snow until Wednesday" */
export function describeOutlook(outlook: Outlook, today: string, t: Messages = en): string {
  const text = t.outlook;
  switch (outlook.type) {
    case 'now': {
      const kind = text.kinds[outlook.kind];
      return outlook.until ? text.until(kind, formatTime(outlook.until)) : text.allDay(kind);
    }
    case 'soon':
      return text.soon(text.kinds[outlook.kind]);
    case 'starts':
      return text.starts(text.kinds[outlook.kind], formatTime(outlook.at));
    case 'dry':
      return text.dryWeek;
    case 'dryUntil':
      if (outlook.date <= addDays(today, 1)) return text.dryToday;
      // Further away a weekday would be taken for this week's.
      if (outlook.date >= addDays(today, 7)) return text.dryWeek;
      return text.dryUntil(new Date(`${outlook.date}T00:00:00Z`).getUTCDay());
  }
}
