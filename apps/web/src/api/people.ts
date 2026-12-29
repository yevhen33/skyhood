import {
  connectionsSchema,
  foundPeopleSchema,
  type Connection,
  type Person
} from '../lib/peopleSchema';
import { HttpError } from './http';
import { getSupabase } from './supabase';

export const FRIENDS_PATH = '/account/friends';

// What the functions in supabase/migrations raise, or answer when the attempt has to be counted.
const ERROR_CODES = {
  person_not_found: 'notFound',
  request_not_found: 'notFound',
  username_required: 'usernameRequired',
  account_not_active: 'notActive',
  too_many_requests: 'tooMany',
  invalid_report: 'failed',
  not_found: 'gone',
  not_friends: 'notFriends',
  hidden_by_moderator: 'hidden',
  section_closed: 'sectionClosed',
  suggestion_waiting: 'suggestionWaiting'
} as const;

export type PeopleErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export class PeopleError extends HttpError {
  readonly code: PeopleErrorCode;

  constructor(status: number, message: string) {
    super(status, message);
    this.name = 'PeopleError';
    this.code = Object.hasOwn(ERROR_CODES, message)
      ? ERROR_CODES[message as keyof typeof ERROR_CODES]
      : 'failed';
  }
}

interface Result {
  data: unknown;
  error: { message: string } | null;
  status: number;
}

/** The data of an answer, or the error in it. */
export function unwrap({ data, error, status }: Result): unknown {
  if (error) throw new PeopleError(status, error.message);
  // The request itself succeeded, so the refusal has no status of its own.
  if (typeof data === 'string' && Object.hasOwn(ERROR_CODES, data)) {
    throw new PeopleError(409, data);
  }
  return data;
}

export const REPORT_REASONS = [
  'spam',
  'harassment',
  'impersonation',
  'inappropriate',
  'other'
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

/** The person isn't told. Repeating a report while the first one is open changes nothing. */
export async function reportPerson(
  person: string,
  reason: ReportReason,
  details: string
): Promise<void> {
  const supabase = await getSupabase();
  unwrap(await supabase.rpc('report_person', { person, reason, details }));
}

/** The address that opens the search with `username`, after signing in if needed. */
export function inviteLink(username: string): string {
  return `${window.location.origin}${FRIENDS_PATH}?add=${encodeURIComponent(username)}`;
}

export async function searchPeople(query: string): Promise<Person[]> {
  const supabase = await getSupabase();
  // The database answers only a search that it has counted.
  unwrap(await supabase.rpc('count_search', { query }));
  return foundPeopleSchema.parse(unwrap(await supabase.rpc('search_people', { query })));
}

/** Everyone the user has something to do with. A friend the profile is hidden from is there twice. */
export async function loadConnections(): Promise<Connection[]> {
  const supabase = await getSupabase();
  return connectionsSchema.parse(unwrap(await supabase.rpc('my_people')));
}

export type PeopleAction =
  'ask' | 'accept' | 'decline' | 'cancel' | 'unfriend' | 'hide' | 'unhide' | 'block' | 'unblock';

/** Does `action` of user `me` to `person`. Who may do what is decided by the database. */
export async function changeConnection(
  action: PeopleAction,
  me: string,
  person: string
): Promise<void> {
  const supabase = await getSupabase();
  const run = (): PromiseLike<Result> => {
    switch (action) {
      case 'ask':
        return supabase.rpc('send_friend_request', { person });
      case 'accept':
        return supabase.rpc('accept_friend_request', { person });
      case 'block':
        return supabase.rpc('block_person', { person });
      case 'decline':
        return supabase.from('friend_requests').delete().match({ from_user: person, to_user: me });
      case 'cancel':
        return supabase.from('friend_requests').delete().match({ from_user: me, to_user: person });
      case 'unfriend': {
        // Stored once per pair, the smaller id first.
        const [user_a, user_b] = [me, person].sort();
        return supabase.from('friendships').delete().match({ user_a, user_b });
      }
      case 'hide':
        return supabase
          .from('profile_hidden_from')
          .insert({ owner_id: me, hidden_from_id: person });
      case 'unhide':
        return supabase
          .from('profile_hidden_from')
          .delete()
          .match({ owner_id: me, hidden_from_id: person });
      case 'unblock':
        return supabase.from('blocks').delete().match({ blocker_id: me, blocked_id: person });
    }
  };
  unwrap(await run());
}
