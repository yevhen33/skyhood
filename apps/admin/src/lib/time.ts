/**
 * One zone for all staff, named next to every time. Pages are rendered on the server, whose own zone
 * is UTC on Vercel and doesn't matter to anyone.
 */
const TIME_ZONE = 'Europe/Kyiv';

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000]
];

/** "10 minutes ago", "yesterday"; older than a week, the date. */
export function formatWhen(iso: string, language: string, now: Date = new Date()): string {
  const elapsed = now.getTime() - new Date(iso).getTime();
  if (elapsed >= 7 * 86_400_000) return formatDate(iso, language);
  const relative = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  for (const [unit, size] of UNITS) {
    if (elapsed >= size) return relative.format(-Math.floor(elapsed / size), unit);
  }
  return relative.format(0, 'minute');
}

export function formatDate(iso: string, language: string): string {
  return new Date(iso).toLocaleDateString(language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: TIME_ZONE
  });
}

export function formatDateTime(iso: string, language: string): string {
  return new Date(iso).toLocaleString(language, {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TIME_ZONE,
    timeZoneName: 'short'
  });
}

/** The moment a day (YYYY-MM-DD) begins in the staff's time zone, for database filters. */
export function startOfDay(day: string): string {
  const utcMidnight = new Date(`${day}T00:00:00Z`);
  // Kyiv is ahead of UTC, and its clocks change after this moment, so its hour is the offset.
  const offsetHours = Number(
    utcMidnight.toLocaleString('en-GB', { hour: '2-digit', timeZone: TIME_ZONE })
  );
  utcMidnight.setUTCHours(-offsetHours);
  return utcMidnight.toISOString();
}
