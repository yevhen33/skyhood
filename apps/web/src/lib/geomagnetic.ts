import type { KpPeriod } from './spaceWeatherSchema';
import { addDays, localDateTimeInTimeZone } from './format';
import type { Severity } from './indices';

const PERIOD_MS = 3 * 60 * 60 * 1000;

/** NOAA G scale, by the rounded Kp: 5 is G1, 9 is G5. */
export type StormScale = 1 | 2 | 3 | 4 | 5;

export type KpLevel =
  | { type: 'quiet'; severity: Severity }
  | { type: 'active'; severity: Severity }
  | { type: 'storm'; scale: StormScale; severity: Severity };

/** Kp comes in thirds; NOAA counts "5-" (4.67) as a G1 storm, so the level uses the rounded value. */
export function kpLevel(kp: number): KpLevel {
  const rounded = Math.round(kp);
  if (rounded <= 3) return { type: 'quiet', severity: 'good' };
  if (rounded === 4) return { type: 'active', severity: 'moderate' };
  return {
    type: 'storm',
    scale: Math.min(rounded - 4, 5) as StormScale,
    severity: rounded >= 7 ? 'poor' : 'moderate'
  };
}

/** The period that contains `now`; null when the data doesn't reach it. */
export function currentKp(periods: KpPeriod[], now: Date): KpPeriod | null {
  const time = now.getTime();
  return (
    periods.find(period => {
      const start = Date.parse(period.time);
      return start <= time && time < start + PERIOD_MS;
    }) ?? null
  );
}

export interface KpDay {
  /** Local date of the place, YYYY-MM-DD. */
  date: string;
  maxKp: number;
}

/** The highest Kp of each local day from `today`, as far as the forecast reaches. */
export function dailyMaxKp(
  periods: KpPeriod[],
  timeZone: string,
  today: string,
  count = 3
): KpDay[] {
  const max = new Map<string, number>();
  for (const period of periods) {
    const date = localDateTimeInTimeZone(new Date(period.time), timeZone)?.slice(0, 10);
    if (date === undefined) continue;
    max.set(date, Math.max(max.get(date) ?? 0, period.kp));
  }
  return Array.from({ length: count }, (_, index) => addDays(today, index)).flatMap(date => {
    const maxKp = max.get(date);
    return maxKp === undefined ? [] : [{ date, maxKp }];
  });
}
