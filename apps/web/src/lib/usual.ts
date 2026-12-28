import type { TemperatureUnit } from '../store/unitsStore';

/** The standard period for climate normals (WMO). */
export const USUAL_YEARS = { first: 1991, last: 2020 };
const DAYS_AROUND = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
/** With fewer days than this (of 450) the average says little. */
const MIN_DAYS = 300;
/**
 * The archive and the forecast come from different models, which differ by a degree or two in some
 * places. Less than this (3 °C) would not be news but noise.
 */
const NOTICEABLE: Record<TemperatureUnit, number> = { celsius: 3, fahrenheit: 5.4 };

/** What the highest temperature of a day is around this date. */
export interface UsualTemperature {
  mean: number;
  /** Half of the days were between these two. */
  low: number;
  high: number;
}

export interface UsualComparison extends UsualTemperature {
  today: number;
  /** Whole degrees, positive when it's warmer than usual. */
  difference: number;
}

/** The two weeks around `date` ("2026-12-24") in each of the years. */
export function usualPeriods(date: string): { start: string; end: string }[] {
  const [, month = 1, day = 1] = date.split('-').map(Number);
  const isoDate = (time: number) => new Date(time).toISOString().slice(0, 10);
  return Array.from({ length: USUAL_YEARS.last - USUAL_YEARS.first + 1 }, (_, index) => {
    // February 29 becomes March 1 in most years: no matter for two weeks.
    const middle = Date.UTC(USUAL_YEARS.first + index, month - 1, day);
    return {
      start: isoDate(middle - DAYS_AROUND * DAY_MS),
      end: isoDate(middle + DAYS_AROUND * DAY_MS)
    };
  });
}

export function usualTemperature(values: readonly (number | null)[]): UsualTemperature | null {
  const known = values.filter(value => value !== null).sort((a, b) => a - b);
  const low = known[Math.floor(known.length / 4)];
  const high = known[Math.floor((known.length * 3) / 4)];
  if (known.length < MIN_DAYS || low === undefined || high === undefined) return null;
  return { mean: known.reduce((sum, value) => sum + value, 0) / known.length, low, high };
}

/** Null when the day is close to usual or within the usual range. All temperatures are in `unit`. */
export function compareWithUsual(
  today: number | null | undefined,
  usual: UsualTemperature | null | undefined,
  unit: TemperatureUnit
): UsualComparison | null {
  if (today === null || today === undefined || !usual) return null;
  if (Math.abs(today - usual.mean) < NOTICEABLE[unit]) return null;
  // From the rounded numbers, which stand next to each other on the screen.
  const shown = Math.round(today);
  if (shown >= Math.round(usual.low) && shown <= Math.round(usual.high)) return null;
  return { ...usual, today, difference: shown - Math.round(usual.mean) };
}
