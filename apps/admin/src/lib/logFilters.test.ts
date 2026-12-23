import { describe, expect, it } from 'vitest';
import { isUsername, logHref, nextDay, parseLogFilters } from './logFilters';

const ID = '0b6c1f0e-8a4e-4d61-9a43-6f1b0d3c2a11';

describe('parseLogFilters', () => {
  it('keeps valid filters', () => {
    expect(
      parseLogFilters({
        staff: ID,
        person: '@Oleg_P',
        action: 'ban',
        from: '2026-12-01',
        to: '2026-12-22',
        before: '120'
      })
    ).toEqual({
      staff: ID,
      person: 'oleg_p',
      action: 'ban',
      from: '2026-12-01',
      to: '2026-12-22',
      before: 120
    });
  });

  it('drops what is malformed instead of sending it to the database', () => {
    expect(
      parseLogFilters({
        staff: 'admin',
        action: 'drop',
        from: '2026-02-30',
        to: '22.12.2026',
        before: '-1'
      })
    ).toEqual({});
    expect(parseLogFilters({ before: '1.5', action: ['ban', 'lift'] })).toEqual({});
  });

  it('keeps a person nobody can be, to say so instead of showing everything', () => {
    expect(parseLogFilters({ person: ' @Іван Петренко ' })).toEqual({ person: 'іван петренко' });
    expect(isUsername('іван петренко')).toBe(false);
    expect(isUsername('oleg,p)')).toBe(false);
    expect(isUsername('oleg_p')).toBe(true);
    expect(parseLogFilters({ person: ' @ ' })).toEqual({});
  });

  it('takes an id for a person', () => {
    expect(parseLogFilters({ person: ID })).toEqual({ person: ID });
  });
});

describe('nextDay', () => {
  it('crosses months and years', () => {
    expect(nextDay('2026-12-31')).toBe('2027-01-01');
    expect(nextDay('2028-02-28')).toBe('2028-02-29');
  });
});

describe('logHref', () => {
  it('builds the address in a stable order', () => {
    expect(logHref({})).toBe('/log');
    expect(logHref({ before: 40, action: 'ban', person: 'oleg_p' })).toBe(
      '/log?person=oleg_p&action=ban&before=40'
    );
  });
});
