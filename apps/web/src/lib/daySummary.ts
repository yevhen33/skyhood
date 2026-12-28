import type { DailyForecast, HourlyForecast } from '../api/types';
import { en, type Messages } from '../i18n/messages/en';
import { addDays, formatDayMonth, formatTemperature } from './format';
import { hoursForDate } from './hourly';
import { isWetHour, kindOf, precipitationKind, type PrecipitationKind } from './precipitation';
import { describeWeatherCode } from './weatherCode';
import { WET_PROBABILITY } from './weatherLimits';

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

/**
 * The forecast in words: tomorrow and the week. What the forecast lacks is left out.
 * "Lviv tomorrow: rain in the morning, -1° to 5°. Next 7 days: warmest on 20 December, up to 8°, …"
 */
export function summarizeDays(
  { days, hourly, today, cityName }: SummaryInput,
  t: Messages = en
): string {
  const text = t.daily;
  const sentences: string[] = [];

  const date = addDays(today, 1);
  const tomorrow = days.find(day => day.date === date);
  if (tomorrow && tomorrow.tempMin !== null && tomorrow.tempMax !== null) {
    const weather = describeDay(tomorrow, hoursForDate(hourly, date), t);
    if (tomorrow.weatherCode !== null) {
      sentences.push(
        text.summaryTomorrow(
          cityName,
          weather.charAt(0).toLocaleLowerCase(t.locale) + weather.slice(1),
          formatTemperature(tomorrow.tempMin),
          formatTemperature(tomorrow.tempMax)
        )
      );
    }
  }

  const week = days.slice(0, WEEK);
  const warmest = week.reduce<DailyForecast | undefined>(
    (best, day) =>
      day.tempMax !== null && (best?.tempMax == null || day.tempMax > best.tempMax) ? day : best,
    undefined
  );
  if (week.length === WEEK && warmest) {
    const chances = week.map(day => day.precipitationProbability);
    const parts = [
      text.summaryWarmest(WEEK, formatDayMonth(warmest.date, t), formatTemperature(warmest.tempMax))
    ];
    if (!chances.includes(null)) {
      parts.push(
        text.summaryWet(chances.filter(chance => (chance ?? 0) >= WET_PROBABILITY).length)
      );
    }
    sentences.push(`${parts.join(', ')}.`);
  }
  return sentences.join(' ');
}
