import type { TemperatureUnit } from './unitDefaults.js';
import { en, type Messages } from '../i18n/messages/en.js';

const MISSING = '—';

// Open-Meteo returns plain dates ("2026-12-15"). Parsing them as UTC and formatting in UTC
// keeps the weekday stable regardless of the viewer's own time zone.
function parseIsoDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00Z`);
}

export function addDays(isoDate: string, days: number): string {
  const date = parseIsoDate(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function capitalize(value: string): string {
  return value.charAt(0).toLocaleUpperCase() + value.slice(1);
}

/** "Today" or a short weekday with the day of the month ("Sat, 19"). */
export function formatDayLabel(isoDate: string, today: string, t: Messages = en): string {
  if (isoDate === today) return t.time.today;
  const date = parseIsoDate(isoDate);
  const weekday = date.toLocaleDateString(t.locale, { weekday: 'short', timeZone: 'UTC' });
  // Some locales (Russian) write weekdays in lower case; this is a standalone label.
  return `${capitalize(weekday)}, ${date.getUTCDate()}`;
}

/** "Wednesday, December 23" */
export function formatLongDate(isoDate: string, t: Messages = en): string {
  return capitalize(
    parseIsoDate(isoDate).toLocaleDateString(t.locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'UTC'
    })
  );
}

/** "December 23" */
export function formatDayMonth(isoDate: string, t: Messages = en): string {
  return parseIsoDate(isoDate).toLocaleDateString(t.locale, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC'
  });
}

// Times already come in the place's local time ("2026-12-15T07:51"), so no Date conversion.
export function formatTime(isoDateTime: string): string {
  return isoDateTime.slice(11, 16) || MISSING;
}

/**
 * Local date and time ("2026-12-17T08:05") at `date` in an IANA time zone, in the same format
 * as Open-Meteo's local times, or null if the zone is unknown.
 */
export function localDateTimeInTimeZone(date: Date, timeZone: string): string | null {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone
    }).formatToParts(date);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find(item => item.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

/** "just now", "5 min ago", "2 h ago" for a past timestamp. */
export function formatTimeAgo(timestamp: number, now: number, t: Messages = en): string {
  const minutes = Math.floor(Math.max(0, now - timestamp) / 60_000);
  if (minutes < 1) return t.time.justNow;
  if (minutes < 60) return t.time.minutesAgo(minutes);
  return t.time.hoursAgo(Math.floor(minutes / 60));
}

export function formatTemperature(value: number | null): string {
  if (value === null) return MISSING;
  // `+ 0` turns -0 into 0 so we never render "-0°".
  return `${Math.round(value) + 0}°`;
}

/** Spoken form of a temperature, e.g. "minus 3 degrees Celsius". */
export function describeTemperature(
  value: number | null,
  unit: TemperatureUnit = 'celsius',
  t: Messages = en
): string {
  if (value === null) return t.temperature.notAvailable;
  return t.temperature.spoken(Math.round(value) + 0, unit);
}

export function formatPercent(value: number | null): string {
  return value === null ? MISSING : `${Math.round(value)}%`;
}

// Building an Intl.NumberFormat is costly and the forecast formats hundreds of values.
const numberFormats = new Map<string, Intl.NumberFormat>();

function numberFormat(locale: string, fractionDigits: number): Intl.NumberFormat {
  const key = `${locale}:${fractionDigits}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, {
      maximumFractionDigits: fractionDigits,
      useGrouping: false
    });
    numberFormats.set(key, format);
  }
  return format;
}

/** Rounds to at most `fractionDigits` and drops trailing zeros, with the locale's decimal sign. */
export function formatNumber(value: number | null, fractionDigits = 1, t: Messages = en): string {
  if (value === null) return MISSING;
  return numberFormat(t.locale, fractionDigits).format(value);
}

export function windDirectionLabel(degrees: number | null, t: Messages = en): string {
  if (degrees === null) return '';
  const normalized = ((degrees % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % t.compass.length;
  return t.compass[index] ?? '';
}

export function formatPlaceSubtitle(place: { region?: string; country?: string }): string {
  return [place.region, place.country].filter(Boolean).join(', ');
}
