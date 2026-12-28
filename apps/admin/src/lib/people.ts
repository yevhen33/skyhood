import 'server-only';
import { likePattern, withoutAt } from './personRules';
import { createClient } from './supabase/server';

/** Enough to find a person; more is a different query. */
const MAX_RESULTS = 50;
const MAX_LOG_ENTRIES = 100;

export interface PersonRow {
  id: string;
  name: string;
  displayName: string | null;
  username: string | null;
  avatar: string | null;
  visibility: string;
  createdAt: string;
  role: string;
  status: string;
  suspendedUntil: string | null;
}

export interface LogEntry {
  id: number;
  action: string;
  details: Record<string, unknown>;
  reason: string | null;
  createdAt: string;
  actorName: string | null;
}

export interface PersonCard {
  person: PersonRow;
  /** Null on your own card: staff don't learn that they were reported. */
  reportsAbout: number | null;
  reportsBy: number;
  friends: number;
  lastSignInAt: string | null;
  /** Only for admins: the database gives moderators null. */
  email: string | null;
  log: LogEntry[];
}

interface ProfileRecord {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar: string | null;
  visibility: string;
  created_at: string;
}

interface AccessRecord {
  user_id: string;
  role: string;
  status: string;
  suspended_until: string | null;
}

const PROFILE_COLUMNS = 'id, display_name, username, avatar, visibility, created_at';
const ACCESS_COLUMNS = 'user_id, role, status, suspended_until';

function toPerson(profile: ProfileRecord, access: AccessRecord | undefined): PersonRow {
  return {
    id: profile.id,
    name: profile.display_name ?? profile.username ?? '',
    displayName: profile.display_name,
    username: profile.username,
    avatar: profile.avatar,
    visibility: profile.visibility,
    createdAt: profile.created_at,
    role: access?.role ?? 'user',
    status: access?.status ?? 'active',
    suspendedUntil: access?.suspended_until ?? null
  };
}

async function withAccess(profiles: ProfileRecord[]): Promise<PersonRow[]> {
  if (profiles.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('user_access')
    .select(ACCESS_COLUMNS)
    .in(
      'user_id',
      profiles.map(profile => profile.id)
    )
    .returns<AccessRecord[]>();
  if (error) throw new Error(`Loading access failed: ${error.code}`);
  const access = new Map(data.map(row => [row.user_id, row]));
  return profiles.map(profile => toPerson(profile, access.get(profile.id)));
}

/** By username or name, row-level security lets only staff read every profile. */
export async function searchPeople(query: string): Promise<PersonRow[]> {
  const supabase = await createClient();
  // Two queries instead of or(): a comma or bracket in the query would break that filter.
  const [byUsername, byName] = await Promise.all([
    supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .ilike('username', likePattern(withoutAt(query)))
      .order('username')
      .limit(MAX_RESULTS)
      .returns<ProfileRecord[]>(),
    supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .ilike('display_name', likePattern(query))
      .order('display_name')
      .limit(MAX_RESULTS)
      .returns<ProfileRecord[]>()
  ]);
  if (byUsername.error || byName.error) throw new Error('Searching people failed');
  const found = new Map<string, ProfileRecord>();
  for (const profile of [...byUsername.data, ...byName.data]) found.set(profile.id, profile);
  return withAccess([...found.values()].slice(0, MAX_RESULTS));
}

interface SummaryRecord {
  reports_about: number | null;
  reports_by: number;
  friends: number;
  last_sign_in_at: string | null;
  email: string | null;
}

interface LogRecord {
  id: number;
  action: string;
  details: Record<string, unknown>;
  reason: string | null;
  created_at: string;
  actor_id: string | null;
}

/** Null when there is no such person. */
export async function loadPersonCard(id: string): Promise<PersonCard | null> {
  const supabase = await createClient();
  const [profile, summary, log] = await Promise.all([
    supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', id).maybeSingle<ProfileRecord>(),
    supabase.rpc('staff_person_summary', { person: id }).maybeSingle<SummaryRecord>(),
    supabase
      .from('moderation_actions')
      .select('id, action, details, reason, created_at, actor_id')
      .eq('target_id', id)
      .order('created_at', { ascending: false })
      .limit(MAX_LOG_ENTRIES)
      .returns<LogRecord[]>()
  ]);
  if (profile.error || log.error) throw new Error('Loading the person failed');
  if (!profile.data) return null;
  if (summary.error) throw new Error(`Loading the summary failed: ${summary.error.message}`);

  const [person] = await withAccess([profile.data]);
  const actorIds = [
    ...new Set(log.data.flatMap(entry => (entry.actor_id ? [entry.actor_id] : [])))
  ];
  const actors =
    actorIds.length === 0
      ? { data: [] as Pick<ProfileRecord, 'id' | 'display_name' | 'username'>[], error: null }
      : await supabase
          .from('profiles')
          .select('id, display_name, username')
          .in('id', actorIds)
          .returns<Pick<ProfileRecord, 'id' | 'display_name' | 'username'>[]>();
  if (actors.error) throw new Error('Loading staff names failed');
  const actorNames = new Map(
    actors.data.map(actor => [actor.id, actor.display_name ?? actor.username ?? ''])
  );
  const counts = summary.data;

  return {
    person: person ?? toPerson(profile.data, undefined),
    reportsAbout: counts?.reports_about ?? null,
    reportsBy: Number(counts?.reports_by ?? 0),
    friends: Number(counts?.friends ?? 0),
    lastSignInAt: counts?.last_sign_in_at ?? null,
    email: counts?.email ?? null,
    log: log.data.map(entry => ({
      id: entry.id,
      action: entry.action,
      details: entry.details,
      reason: entry.reason,
      createdAt: entry.created_at,
      actorName: entry.actor_id ? (actorNames.get(entry.actor_id) ?? null) : null
    }))
  };
}
