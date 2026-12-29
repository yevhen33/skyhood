import 'server-only';
import { isActiveStaff, type AccessRow } from './access';
import { chunks, MAX_IDS } from './chunks';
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
const CONTENT_COLUMNS = `${REPORT_COLUMNS}, content_kind, content_id, content_text`;
const UNDEFINED_COLUMN = '42703';
const NO_CONTENT = { content_kind: null, content_id: null, content_text: null };
/** Open work is shown whole; of the closed reports, the newest. */
const MAX_ROWS = 1000;
const MAX_CLOSED_ROWS = 200;

const NO_ACCESS: AccessRow = { role: 'user', status: 'active', suspended_until: null };

export interface Person {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  createdAt: string | null;
  role: string;
  /** Can sign in to the panel now. */
  isActiveStaff: boolean;
}

export interface ReportQueue {
  groups: ReportGroup[];
  /** Everyone the page names: reported people, and staff who took or closed reports. */
  people: Record<string, Person>;
  counts: { new: number; in_progress: number };
}

async function loadPeople(ids: readonly string[]): Promise<Record<string, Person>> {
  const parts = await Promise.all(chunks(ids, MAX_IDS).map(loadSomePeople));
  return Object.assign({}, ...parts) as Record<string, Person>;
}

async function loadSomePeople(ids: readonly string[]): Promise<Record<string, Person>> {
  const supabase = await createClient();
  const [profiles, access] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, display_name, username, avatar, created_at')
      .in('id', ids),
    supabase.from('user_access').select('user_id, role, status, suspended_until').in('user_id', ids)
  ]);
  if (profiles.error || access.error) throw new Error('Loading people failed');
  const accessOf = new Map(access.data.map(row => [row.user_id as string, row as AccessRow]));
  return Object.fromEntries(
    profiles.data.map(row => [
      row.id as string,
      {
        id: row.id as string,
        name: (row.display_name as string | null) ?? (row.username as string | null) ?? '',
        username: row.username as string | null,
        avatar: row.avatar as string | null,
        createdAt: row.created_at as string | null,
        role: accessOf.get(row.id as string)?.role ?? 'user',
        isActiveStaff: isActiveStaff(accessOf.get(row.id as string) ?? NO_ACCESS)
      }
    ])
  );
}

/** The queue of one tab. Row-level security lets only active staff with 2FA read reports. */
export async function loadReportQueue(tab: ReportTab): Promise<ReportQueue> {
  const supabase = await createClient();
  const load = (columns: string) => {
    const query = supabase.from('reports').select(columns).eq('status', STATUS_OF_TAB[tab]);
    return (
      tab === 'closed'
        ? query.order('closed_at', { ascending: false }).limit(MAX_CLOSED_ROWS)
        : query.order('created_at', { ascending: false }).limit(MAX_ROWS)
    ).overrideTypes<Partial<ReportRow>[], { merge: false }>();
  };
  // After a release the panel is there before the migration of the forum (#314) is run by hand.
  const loadRows = async () => {
    const result = await load(CONTENT_COLUMNS);
    return result.error?.code === UNDEFINED_COLUMN ? load(REPORT_COLUMNS) : result;
  };
  const [rows, open] = await Promise.all([
    loadRows(),
    supabase.from('reports').select('reported_id, status').neq('status', 'closed').limit(MAX_ROWS)
  ]);
  if (rows.error || open.error) throw new Error('Loading reports failed');

  const groups = groupReports(
    rows.data.map(row => ({ ...NO_CONTENT, ...row }) as ReportRow),
    tab
  );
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
export async function countNewReports(): Promise<number | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('reports')
    .select('reported_id')
    .eq('status', 'open')
    .limit(MAX_ROWS);
  if (error) {
    // Only a badge: the page itself shows the failure.
    console.error('Counting reports failed', error.code);
    return null;
  }
  return new Set(data.map(row => row.reported_id as string)).size;
}
