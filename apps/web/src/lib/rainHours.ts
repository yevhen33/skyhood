import type { HourlyForecast } from '../api/types';
import type { Messages } from '../i18n';
import { formatDayLabel, formatTime, localDateTimeInTimeZone } from './format';

/** Local time of a UTC hour ("2026-12-24T14") at the place; the hour itself if the zone is unknown. */
export function localRainHour(hour: string, timeZone: string): string {
  return localDateTimeInTimeZone(new Date(`${hour}:00:00Z`), timeZone) ?? `${hour}:00`;
}

/** "Fri, 25, 08:00", or only the time today. */
export function rainHourLabel(localHour: string, today: string, t: Messages): string {
  const date = localHour.slice(0, 10);
  const time = formatTime(localHour);
  return date === today ? time : `${formatDayLabel(date, today, t)}, ${time}`;
}

/** The hour with the most rain at the place, the first one if it stays dry: worth showing first. */
export function wettestHour(localHours: string[], hourly: HourlyForecast[]): number {
  const amounts = new Map(hourly.map(hour => [hour.time.slice(0, 13), hour.precipitation ?? 0]));
  let wettest = 0;
  let most = 0;
  localHours.forEach((hour, index) => {
    const amount = amounts.get(hour.slice(0, 13)) ?? 0;
    if (amount > most) {
      wettest = index;
      most = amount;
    }
  });
  return wettest;
}
