import type { TemperatureUnit } from '../store/unitsStore';
import { usualPeriods, usualTemperature, type UsualTemperature } from '../lib/usual';
import { buildUrl, fetchJson } from './http';

/** Past weather (ERA5 and others). Its rate limit is separate from the forecast's. */
export const ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';

/**
 * The usual highest temperature around `date`, or null where the archive knows too little.
 * One request with a list of periods, which costs 30 of the 600 calls a minute; the whole
 * years would cost five times as much.
 */
export async function getUsualTemperature(
  latitude: number,
  longitude: number,
  date: string,
  unit: TemperatureUnit,
  signal?: AbortSignal
): Promise<UsualTemperature | null> {
  const periods = usualPeriods(date);
  const forEach = (value: number | string) => periods.map(() => value).join(',');
  const years = await fetchJson(
    buildUrl(ARCHIVE_URL, {
      latitude: forEach(latitude),
      longitude: forEach(longitude),
      start_date: periods.map(period => period.start).join(','),
      end_date: periods.map(period => period.end).join(','),
      daily: 'temperature_2m_max',
      timezone: forEach('auto'),
      temperature_unit: unit
    }),
    schemas => schemas.archiveResponseSchema,
    signal
  );
  return usualTemperature(years.flatMap(year => year.daily.temperature_2m_max));
}
