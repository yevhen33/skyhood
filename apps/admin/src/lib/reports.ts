import 'server-only';
import {
  countPeople,
  groupReports,
  STATUS_OF_TAB,
  type ReportGroup,
  type ReportRow,
  type ReportTab
} from './reportQueue';
import { createClient } from './supabase/server';

const REPORT_COLUMNS =
  'id, reported_id, reason, details, status, created_at, assigned_to, decision, decision_reason, closed_by, closed_at';
/** Open work is shown whole; of the closed reports, the newest. */
const MAX_ROWS = 1000;
const MAX_CLOSED_ROWS = 200;

export interface Person {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  createdAt: string | null;
  role: string;
}

export interface ReportQueue {
  groups: ReportGroup[];
  /** Everyone the page names: reported people, and staff who took or closed reports. */
  people: Record<string, Person>;
  counts: { new: number; in_progress: number };
}

async function loadPeople(ids: readonly string[]): Promise<Record<string, Person>> {
  if (ids.length === 0) return {};
  const supabase = await createClient();
  const [profiles, access] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, display_name, username, avatar, created_at')
      .in('id', ids),
    supabase.from('user_access').select('user_id, role').in('user_id', ids)
  ]);
  if (profiles.error || access.error) throw new Error('Loading people failed');
  const roles = new Map(access.data.map(row => [row.user_id as string, row.role as string]));
  return Object.fromEntries(
    profiles.data.map(row => [
      row.id as string,
      {
        id: row.id as string,
        name: (row.display_name as string | null) ?? (row.username as string | null) ?? '',
        username: row.username as string | null,
        avatar: row.avatar as string | null,
        createdAt: row.created_at as string | null,
        role: roles.get(row.id as string) ?? 'user'
      }
    ])
  );
}

/** The queue of one tab. Row-level security lets only active staff with 2FA read reports. */
export async function loadReportQueue(tab: ReportTab): Promise<ReportQueue> {
  const supabase = await createClient();
  const query = supabase.from('reports').select(REPORT_COLUMNS).eq('status', STATUS_OF_TAB[tab]);
  const [rows, open] = await Promise.all([
    tab === 'closed'
      ? query.order('closed_at', { ascending: false }).limit(MAX_CLOSED_ROWS)
      : query.order('created_at', { ascending: false }).limit(MAX_ROWS),
    supabase.from('reports').select('reported_id, status').neq('status', 'closed').limit(MAX_ROWS)
  ]);
  if (rows.error || open.error) throw new Error('Loading reports failed');

  const groups = groupReports(rows.data as ReportRow[], tab);
  const ids = new Set<string>();
  for (const group of groups) {
    ids.add(group.personId);
    if (group.assignedTo) ids.add(group.assignedTo);
    if (group.closedBy) ids.add(group.closedBy);
  }
  return {
    groups,
    people: await loadPeople([...ids]),
    counts: countPeople(open.data as Pick<ReportRow, 'reported_id' | 'status'>[])
  };
}

/** For the badge in the sidebar: people with new reports. */
export async function countNewReports(): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('reports')
    .select('reported_id')
    .eq('status', 'open')
    .limit(MAX_ROWS);
  if (error) {
    // Only a badge: the page itself shows the failure.
    console.error('Counting reports failed', error.code);
    return 0;
  }
  return new Set(data.map(row => row.reported_id as string)).size;
}
