import { describe, expect, it } from 'vitest';
import {
  canActOn,
  canTakeOver,
  countPeople,
  groupReports,
  parseTab,
  reportedContent,
  toActionError,
  type ReportRow
} from './reportQueue';

let nextId = 1;
function report(overrides: Partial<ReportRow>): ReportRow {
  return {
    id: nextId++,
    reported_id: 'oleg',
    reason: 'harassment',
    details: null,
    status: 'open',
    created_at: '2026-12-22T10:00:00Z',
    assigned_to: null,
    decision: null,
    decision_reason: null,
    closed_by: null,
    closed_at: null,
    content_kind: null,
    content_id: null,
    content_text: null,
    ...overrides
  };
}

describe('groupReports', () => {
  it('makes one row per person, the newest first, with the most frequent reason first', () => {
    const groups = groupReports(
      [
        report({ reason: 'spam', created_at: '2026-12-22T09:00:00Z' }),
        report({ reason: 'harassment', created_at: '2026-12-22T11:00:00Z' }),
        report({ reason: 'harassment', created_at: '2026-12-22T08:00:00Z' }),
        report({ reported_id: 'anna', created_at: '2026-12-22T10:30:00Z' }),
        report({ reported_id: 'bot', status: 'in_progress' })
      ],
      'new'
    );
    expect(groups.map(group => [group.personId, group.reports.length])).toEqual([
      ['oleg', 3],
      ['anna', 1]
    ]);
    expect(groups[0]?.reasons).toEqual([
      { reason: 'harassment', count: 2 },
      { reason: 'spam', count: 1 }
    ]);
    expect(groups[0]?.latestAt).toBe('2026-12-22T11:00:00Z');
    expect(groups[0]?.reports[0]?.created_at).toBe('2026-12-22T11:00:00Z');
  });

  it('keeps who took the reports', () => {
    const [group] = groupReports(
      [report({ status: 'in_progress', assigned_to: 'mod' })],
      'in_progress'
    );
    expect(group?.assignedTo).toBe('mod');
  });

  it('shows each decision about a person apart', () => {
    const closed = (at: string, decision: string) =>
      report({
        status: 'closed',
        closed_at: at,
        decision,
        decision_reason: 'why',
        closed_by: 'mod'
      });
    const groups = groupReports(
      [
        closed('2026-12-01T10:00:00Z', 'no_violation'),
        closed('2026-12-20T10:00:00Z', 'ban'),
        closed('2026-12-20T10:00:00Z', 'ban')
      ],
      'closed'
    );
    expect(groups.map(group => [group.decision, group.reports.length, group.latestAt])).toEqual([
      ['ban', 2, '2026-12-20T10:00:00Z'],
      ['no_violation', 1, '2026-12-01T10:00:00Z']
    ]);
  });
});

describe('countPeople', () => {
  it('counts people, not reports', () => {
    expect(
      countPeople([
        { reported_id: 'a', status: 'open' },
        { reported_id: 'a', status: 'open' },
        { reported_id: 'b', status: 'in_progress' },
        { reported_id: 'c', status: 'closed' }
      ])
    ).toEqual({ new: 1, in_progress: 1 });
  });
});

describe('canActOn', () => {
  const moderator = { id: 'm', role: 'moderator' } as const;
  const admin = { id: 'a', role: 'admin' } as const;
  it.each([
    [moderator, { id: 'u', role: 'user' }, true],
    [moderator, { id: 'v', role: 'moderator' }, false],
    [moderator, { id: 'a', role: 'admin' }, false],
    [moderator, { id: 'm', role: 'user' }, false],
    [admin, { id: 'v', role: 'moderator' }, true],
    [admin, { id: 'b', role: 'admin' }, false]
  ])('%o on %o → %s', (actor, person, expected) => {
    expect(canActOn(actor, person)).toBe(expected);
  });
});

describe('small parsers', () => {
  it('falls back to the new reports for an unknown tab', () => {
    expect(parseTab('closed')).toBe('closed');
    expect(parseTab('../x')).toBe('new');
    expect(parseTab(undefined)).toBe('new');
  });

  it('knows the refusals of the database and nothing else', () => {
    expect(toActionError('taken_by_someone_else')).toBe('taken_by_someone_else');
    expect(toActionError('relation "x" does not exist')).toBe('failed');
    expect(toActionError(undefined)).toBe('failed');
  });
});

describe('canTakeOver', () => {
  it('lets an admin take from anyone, a moderator only from staff who left', () => {
    expect(canTakeOver({ role: 'admin' }, { isActiveStaff: true })).toBe(true);
    expect(canTakeOver({ role: 'moderator' }, { isActiveStaff: true })).toBe(false);
    expect(canTakeOver({ role: 'moderator' }, { isActiveStaff: false })).toBe(true);
    expect(canTakeOver({ role: 'moderator' }, undefined)).toBe(true);
  });
});

describe('reportedContent', () => {
  it('shows each reported text once, and none for reports about the person', () => {
    const about = { content_kind: 'thread', content_id: 'a' };
    expect(
      reportedContent([
        report({ ...about, content_text: 'Newest' }),
        report({ ...about, content_text: 'Older' }),
        report({ content_kind: 'reply', content_id: 'b', content_text: 'Reply' }),
        report({ content_kind: 'photo', content_id: 'c', content_text: 'Unknown' }),
        report({})
      ])
    ).toEqual([
      { kind: 'thread', id: 'a', text: 'Newest' },
      { kind: 'reply', id: 'b', text: 'Reply' }
    ]);
  });
});
