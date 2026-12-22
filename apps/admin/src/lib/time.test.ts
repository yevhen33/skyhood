import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatDate, formatDateTime, formatWhen, startOfDay } from './time';

const now = new Date('2026-12-22T12:00:00Z');

describe('formatWhen', () => {
  it.each([
    ['2026-12-22T11:59:30Z', 'en', 'this minute'],
    ['2026-12-22T11:50:00Z', 'en', '10 minutes ago'],
    ['2026-12-22T09:00:00Z', 'en', '3 hours ago'],
    ['2026-12-21T11:00:00Z', 'en', 'yesterday'],
    ['2026-12-22T11:50:00Z', 'ru', '10 минут назад'],
    ['2026-12-01T12:00:00Z', 'en', 'December 1, 2026']
  ])('%s in %s → %s', (iso, language, expected) => {
    expect(formatWhen(iso, language, now)).toBe(expected);
  });
});

describe("the staff's time zone", () => {
  // As on Vercel; a computer in Kyiv would hide a missing time zone.
  beforeEach(() => vi.stubEnv('TZ', 'UTC'));
  afterEach(() => vi.unstubAllEnvs());

  it('shows Kyiv time and says so', () => {
    expect(formatDateTime('2026-12-22T22:30:00Z', 'en')).toBe('December 23 at 12:30 AM GMT+2');
    expect(formatDateTime('2026-07-01T09:00:00Z', 'en')).toBe('July 1 at 12:00 PM GMT+3');
    expect(formatDate('2026-12-31T22:30:00Z', 'en')).toBe('January 1, 2027');
  });

  it.each([
    ['2026-12-22', '2026-12-21T22:00:00.000Z'],
    ['2026-07-01', '2026-06-30T21:00:00.000Z'],
    // The clocks change at 03:00 and 04:00 of these days.
    ['2026-03-29', '2026-03-28T22:00:00.000Z'],
    ['2026-03-30', '2026-03-29T21:00:00.000Z'],
    ['2026-10-25', '2026-10-24T21:00:00.000Z'],
    ['2026-10-26', '2026-10-25T22:00:00.000Z']
  ])('begins %s at %s', (day, start) => {
    expect(startOfDay(day)).toBe(start);
  });
});
