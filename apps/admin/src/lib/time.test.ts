import { describe, expect, it } from 'vitest';
import { formatWhen } from './time';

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
