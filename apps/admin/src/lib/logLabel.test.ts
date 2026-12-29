import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/en';
import { ru } from '@/i18n/ru';
import { logLabel } from './logLabel';

describe('logLabel', () => {
  it.each([
    [{ action: 'take_reports', details: { count: 2 } }, 'Took 2 reports'],
    [
      { action: 'close_reports', details: { decision: 'suspend', days: 7, count: 3 } },
      'Closed reports: Suspend, 7 days'
    ],
    [
      { action: 'close_reports', details: { decision: 'no_violation' } },
      'Closed reports: No violation'
    ],
    [{ action: 'suspend', details: { days: 1 } }, 'Suspended for 1 day'],
    [
      { action: 'suspend', details: { days: 1, longer_stays: true } },
      'Suspended for 1 day (the longer suspension stays)'
    ],
    [
      { action: 'close_reports', details: { decision: 'suspend', days: 1, longer_stays: true } },
      'Closed reports: Suspend, 1 day (the longer suspension stays)'
    ],
    [
      { action: 'set_role', details: { from: 'user', to: 'moderator' } },
      'Changed the role to Moderator'
    ],
    [
      { action: 'close_reports', details: { decision: 'hide_content' } },
      'Closed reports: Hide what was written'
    ],
    [{ action: 'show_content', details: {} }, 'Showed hidden forum content again'],
    [
      { action: 'open_section', details: { title: 'Parties', section: 'parties' } },
      'Opened the section: Parties'
    ],
    [{ action: 'ban', details: {} }, 'Banned'],
    [{ action: 'something_new', details: {} }, 'something_new']
  ])('%o → %s', (entry, expected) => {
    expect(logLabel(entry, en)).toBe(expected);
  });

  it('uses Russian plurals', () => {
    expect(logLabel({ action: 'suspend', details: { days: 30 } }, ru)).toBe(
      'Приостановлен на 30 дней'
    );
  });
});
