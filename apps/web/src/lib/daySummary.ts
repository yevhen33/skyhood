import type { DailyForecast, HourlyForecast } from '../api/types.js';
import { en, type Messages } from '../i18n/messages/en.js';
import { addDays, formatDayMonth, formatTemperature } from './format.js';
import { hoursForDate } from './hourly.js';
import {
  isWetHour,
  kindOf,
  precipitationKind,
  SHOWN_PROBABILITY,
  type PrecipitationKind
} from './precipitation.js';
import { describeWeatherCode } from './weatherCode.js';
import { WET_PROBABILITY } from './weatherLimits.js';

export const DAY_PARTS = ['night', 'morning', 'afternoon', 'evening'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

export interface WetParts {
  kind: PrecipitationKind;
  parts: DayPart[];
}

function partOf(hour: HourlyForecast): DayPart {
  const index = Math.floor(Number(hour.time.slice(11, 13)) / 6);
  return DAY_PARTS[index] ?? 'night';
}

/** The parts of a day with likely rain or snow, or null for a dry day. */
export function wetParts(hours: HourlyForecast[]): WetParts | null {
  const wet = hours.filter(isWetHour);
  if (wet.length === 0) return null;
  const parts = new Set(wet.map(partOf));
  return { kind: kindOf(wet), parts: DAY_PARTS.filter(part => parts.has(part)) };
}

/** "Rain in the morning and in the afternoon, dry by the evening" */
export function describeDay(day: DailyForecast, hours: HourlyForecast[], t: Messages = en): string {
  const wet = wetParts(hours);
  if (!wet) {
    const { label } = describeWeatherCode(day.weatherCode, t);
    // The day's code can be for a light rain that is possible but not likely.
    return day.weatherCode === null || precipitationKind(day.weatherCode)
      ? label
      : t.daily.dry(label);
  }
  const kind = t.outlook.kinds[wet.kind];
  if (wet.parts.length === DAY_PARTS.length) return t.daily.wetAllDay(kind);
  const text = t.daily.wet(kind, ...wet.parts.map(part => t.daily.parts[part]));
  return wet.parts.at(-1) === 'afternoon' ? t.daily.dryByEvening(text) : text;
}

const WEEK = 7;

interface SummaryInput {
  /** From today on. */
  days: DailyForecast[];
  hourly: HourlyForecast[];
  /** The place's current local date ("2026-12-17"). */
  today: string;
  cityName?: string;
}

/** The days have a visible chance of rain below the summary, or none is known: don't promise dry weather. */
const isSurelyDry = (chances: (number | null | undefined)[]) =>
  chances.length > 0 && chances.every(chance => chance != null && chance < SHOWN_PROBABILITY);

function describeTomorrow(day: DailyForecast, hours: HourlyForecast[], t: Messages): string {
  const chances = [day, ...hours].map(item => item.precipitationProbability);
  const text =
    wetParts(hours) || (hours.length > 0 && isSurelyDry(chances))
      ? describeDay(day, hours, t)
      : describeWeatherCode(day.weatherCode, t).label;
  return text.charAt(0).toLocaleLowerCase(t.locale) + text.slice(1);
}

/**
 * The forecast in words: tomorrow and the week from tomorrow on, because a part of today is over.
 * What the forecast lacks is left out.
 * "Lviv tomorrow: rain in the morning, -1° to 5°. Next 7 days: warmest on December 20, up to 8°, …"
 */
export function summarizeDays(
  { days, hourly, today, cityName }: SummaryInput,
  t: Messages = en
): string {
  const text = t.daily;
  const sentences: string[] = [];
  const week = days.filter(day => day.date > today).slice(0, WEEK);

  const [tomorrow] = week;
  if (
    tomorrow?.date === addDays(today, 1) &&
    tomorrow.weatherCode !== null &&
    tomorrow.tempMin !== null &&
    tomorrow.tempMax !== null
  ) {
    sentences.push(
      text.summaryTomorrow(
        cityName,
        describeTomorrow(tomorrow, hoursForDate(hourly, tomorrow.date), t),
        formatTemperature(tomorrow.tempMin),
        formatTemperature(tomorrow.tempMax)
      )
    );
  }

  const warmest = week.reduce<DailyForecast | undefined>(
    (best, day) =>
      day.tempMax !== null && (best?.tempMax == null || day.tempMax > best.tempMax) ? day : best,
    undefined
  );
  if (week.length === WEEK && warmest) {
    const parts = [
      text.summaryWarmest(WEEK, formatDayMonth(warmest.date, t), formatTemperature(warmest.tempMax))
    ];
    const chances = week.map(day => day.precipitationProbability);
    const wetDays = chances.filter(chance => (chance ?? 0) >= WET_PROBABILITY).length;
    // A day can have the icon of a light rain with a low chance.
    const isDryWeek =
      isSurelyDry(chances) && week.every(day => precipitationKind(day.weatherCode) === null);
    if (isDryWeek || (wetDays > 0 && !chances.includes(null))) {
      parts.push(text.summaryWet(wetDays));
    }
    sentences.push(`${parts.join(', ')}.`);
  }
  return sentences.join(' ');
}
