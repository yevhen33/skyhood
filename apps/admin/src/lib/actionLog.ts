import 'server-only';
import { isPersonId, isUsername, nextDay, type LogFilters } from './logFilters';
import { createClient } from './supabase/server';
import { startOfDay } from './time';

export const LOG_PAGE_SIZE = 50;

export interface LogPerson {
  id: string;
  name: string;
}

export interface LogRow {
  id: number;
  action: string;
  details: Record<string, unknown>;
  reason: string | null;
  createdAt: string;
  /** Null when the account is gone; the entry stays. */
  actor: LogPerson | null;
  target: LogPerson | null;
}

export interface LogPage {
  rows: LogRow[];
  /** The id to continue from, when there are older entries. */
  nextBefore: number | null;
  /** The username in the filter matches nobody. */
  personUnknown: boolean;
}

interface LogRecord {
  id: number;
  action: string;
  details: Record<string, unknown>;
  reason: string | null;
  created_at: string;
  actor_id: string | null;
  target_id: string | null;
}

interface NameRecord {
  id: string;
  display_name: string | null;
  username: string | null;
}

const nameOf = (profile: NameRecord): string => profile.display_name ?? profile.username ?? '';

/** Moderators and admins of today, for the staff filter. */
export async function loadStaffOptions(): Promise<LogPerson[]> {
  const supabase = await createClient();
  const access = await supabase
    .from('user_access')
    .select('user_id')
    .in('role', ['moderator', 'admin'])
    .returns<{ user_id: string }[]>();
  if (access.error) throw new Error(`Loading staff failed: ${access.error.code}`);
  if (access.data.length === 0) return [];
  const profiles = await supabase
    .from('profiles')
    .select('id, display_name, username')
    .in(
      'id',
      access.data.map(row => row.user_id)
    )
    .returns<NameRecord[]>();
  if (profiles.error) throw new Error(`Loading staff names failed: ${profiles.error.code}`);
  return profiles.data
    .map(profile => ({ id: profile.id, name: nameOf(profile) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** One page of the log, newest first. Row-level security lets only active staff read it. */
export async function loadLogPage(filters: LogFilters): Promise<LogPage> {
  const supabase = await createClient();

  let personId: string | undefined;
  if (filters.person !== undefined) {
    if (isPersonId(filters.person)) {
      personId = filters.person;
    } else if (!isUsername(filters.person)) {
      return { rows: [], nextBefore: null, personUnknown: true };
    } else {
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', filters.person)
        .maybeSingle<{ id: string }>();
      if (error) throw new Error(`Finding the person failed: ${error.code}`);
      if (!data) return { rows: [], nextBefore: null, personUnknown: true };
      personId = data.id;
    }
  }

  let query = supabase
    .from('moderation_actions')
    .select('id, action, details, reason, created_at, actor_id, target_id')
    .order('id', { ascending: false })
    .limit(LOG_PAGE_SIZE + 1);
  if (filters.staff) query = query.eq('actor_id', filters.staff);
  if (personId) query = query.eq('target_id', personId);
  if (filters.action) query = query.eq('action', filters.action);
  if (filters.from) query = query.gte('created_at', startOfDay(filters.from));
  if (filters.to) query = query.lt('created_at', startOfDay(nextDay(filters.to)));
  if (filters.before) query = query.lt('id', filters.before);
  const log = await query.returns<LogRecord[]>();
  if (log.error) throw new Error(`Loading the log failed: ${log.error.code}`);

  const entries = log.data.slice(0, LOG_PAGE_SIZE);
  const ids = [
    ...new Set(
      entries.flatMap(entry => [entry.actor_id, entry.target_id]).filter(id => id !== null)
    )
  ];
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const profiles = await supabase
      .from('profiles')
      .select('id, display_name, username')
      .in('id', ids)
      .returns<NameRecord[]>();
    if (profiles.error) throw new Error(`Loading names failed: ${profiles.error.code}`);
    for (const profile of profiles.data) names.set(profile.id, nameOf(profile));
  }
  const person = (id: string | null): LogPerson | null => {
    if (id === null) return null;
    const name = names.get(id);
    return name === undefined ? null : { id, name };
  };

  return {
    rows: entries.map(entry => ({
      id: entry.id,
      action: entry.action,
      details: entry.details,
      reason: entry.reason,
      createdAt: entry.created_at,
      actor: person(entry.actor_id),
      target: person(entry.target_id)
    })),
    nextBefore: log.data.length > LOG_PAGE_SIZE ? (entries.at(-1)?.id ?? null) : null,
    personUnknown: false
  };
}
