export const REPORT_TABS = ['new', 'in_progress', 'closed'] as const;
export type ReportTab = (typeof REPORT_TABS)[number];

export const REPORT_REASONS = [
  'spam',
  'harassment',
  'impersonation',
  'inappropriate',
  'other'
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const DECISIONS = ['no_violation', 'hide_content', 'hide_name', 'suspend', 'ban'] as const;
export type Decision = (typeof DECISIONS)[number];

export const SUSPENSION_DAYS = [1, 7, 30] as const;
export type SuspensionDays = (typeof SUSPENSION_DAYS)[number];

/** As the database checks it (decision_reason). */
export const MAX_DECISION_REASON_LENGTH = 500;

export type StaffRole = 'moderator' | 'admin';

/** A row of public.reports, as staff read it. */
export interface ReportRow {
  id: number;
  reported_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
  assigned_to: string | null;
  decision: string | null;
  decision_reason: string | null;
  closed_by: string | null;
  closed_at: string | null;
  /** Something the person wrote on the forum, as it was then; null for a report about the person. */
  content_kind: string | null;
  content_id: string | null;
  content_text: string | null;
}

export const CONTENT_KINDS = ['thread', 'reply'] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];

export interface ReportedContent {
  kind: ContentKind;
  id: string;
  text: string;
}

/** The reports about one person in one tab: a row of the queue. */
export interface ReportGroup {
  /** Unique in its tab: the person, and for closed reports also the decision. */
  key: string;
  personId: string;
  reports: ReportRow[];
  /** Each reason with its number of reports, the most frequent first. */
  reasons: { reason: ReportReason; count: number }[];
  /** The newest report, or for closed ones the decision's time. */
  latestAt: string;
  assignedTo: string | null;
  decision: Decision | null;
  decisionReason: string | null;
  closedBy: string | null;
}

/** What was reported, each thing once, with its newest copy. */
export function reportedContent(reports: readonly ReportRow[]): ReportedContent[] {
  const found = new Map<string, ReportedContent>();
  for (const report of reports) {
    const kind = CONTENT_KINDS.find(value => value === report.content_kind);
    if (!kind || !report.content_id || report.content_text === null) continue;
    if (found.has(report.content_id)) continue;
    found.set(report.content_id, { kind, id: report.content_id, text: report.content_text });
  }
  return [...found.values()];
}

export function parseTab(value: unknown): ReportTab {
  return REPORT_TABS.find(tab => tab === value) ?? 'new';
}

export const STATUS_OF_TAB: Record<ReportTab, string> = {
  new: 'open',
  in_progress: 'in_progress',
  closed: 'closed'
};

const isReason = (value: string): value is ReportReason =>
  (REPORT_REASONS as readonly string[]).includes(value);

export const isDecision = (value: unknown): value is Decision =>
  (DECISIONS as readonly unknown[]).includes(value);

export const isSuspensionDays = (value: unknown): value is SuspensionDays =>
  (SUSPENSION_DAYS as readonly unknown[]).includes(value);

const newest = (a: string, b: string): string => (a > b ? a : b);

/**
 * One group per person; closed reports one per decision, since a person may have been reported and
 * judged more than once. Newest first.
 */
export function groupReports(rows: readonly ReportRow[], tab: ReportTab): ReportGroup[] {
  const groups = new Map<string, ReportGroup>();
  for (const row of rows) {
    if (row.status !== STATUS_OF_TAB[tab]) continue;
    const key = tab === 'closed' ? `${row.reported_id}:${row.closed_at ?? ''}` : row.reported_id;
    const at = tab === 'closed' ? (row.closed_at ?? row.created_at) : row.created_at;
    const group = groups.get(key);
    if (group) {
      group.reports.push(row);
      group.latestAt = newest(group.latestAt, at);
      group.assignedTo ??= row.assigned_to;
    } else {
      groups.set(key, {
        key,
        personId: row.reported_id,
        reports: [row],
        reasons: [],
        latestAt: at,
        assignedTo: row.assigned_to,
        decision: isDecision(row.decision) ? row.decision : null,
        decisionReason: row.decision_reason,
        closedBy: row.closed_by
      });
    }
  }
  for (const group of groups.values()) {
    const counts = new Map<ReportReason, number>();
    for (const report of group.reports) {
      const reason = isReason(report.reason) ? report.reason : 'other';
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
    }
    group.reasons = [...counts]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);
    group.reports.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  return [...groups.values()].sort((a, b) => b.latestAt.localeCompare(a.latestAt));
}

/** How many people each tab of open work has; closed reports aren't counted. */
export function countPeople(rows: readonly Pick<ReportRow, 'reported_id' | 'status'>[]): {
  new: number;
  in_progress: number;
} {
  const open = new Set<string>();
  const inProgress = new Set<string>();
  for (const row of rows) {
    if (row.status === 'open') open.add(row.reported_id);
    else if (row.status === 'in_progress') inProgress.add(row.reported_id);
  }
  return { new: open.size, in_progress: inProgress.size };
}

const RANK: Record<StaffRole, number> = { moderator: 1, admin: 2 };
const rankOf = (role: string): number =>
  role === 'moderator' || role === 'admin' ? RANK[role] : 0;

/** The database's rule (private.lock_target): only people below your own rank, never yourself. */
export function canActOn(
  actor: { id: string; role: StaffRole },
  person: { id: string; role: string }
): boolean {
  return actor.id !== person.id && RANK[actor.role] > rankOf(person.role);
}

/** The database's rule (take_reports): an admin takes over from anyone, a moderator from staff who left. */
export function canTakeOver(
  actor: { role: StaffRole },
  assignee: { isActiveStaff: boolean } | undefined
): boolean {
  return actor.role === 'admin' || !assignee?.isActiveStaff;
}

export const ACTION_ERRORS = [
  'not_staff',
  'second_factor_required',
  'not_yourself',
  'not_allowed',
  'person_not_found',
  'taken_by_someone_else',
  'already_banned',
  'no_open_reports',
  'invalid_decision',
  'no_reported_content',
  'not_found',
  'invalid_days',
  'reason_required',
  'reason_too_long',
  'nothing_to_lift',
  'invalid_role',
  'role_unchanged',
  'last_admin',
  'invalid_event',
  'too_many_pinned',
  'no_decision',
  'message_not_found',
  'invalid_status',
  'invalid_newsletter',
  'test_first',
  'no_subscribers',
  'invalid_section_names',
  'section_exists',
  'section_not_found',
  'suggestion_not_found',
  'invalid_post',
  'invalid_link',
  'invalid_feed',
  'post_not_found',
  'feed_not_found',
  'feed_exists',
  'too_many_feeds',
  'failed'
] as const;
export type ActionError = (typeof ACTION_ERRORS)[number];

/** The database raises its refusals with their name as the message. */
export function toActionError(message: string | undefined): ActionError {
  return ACTION_ERRORS.find(code => code === message) ?? 'failed';
}
