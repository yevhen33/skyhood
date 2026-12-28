import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import * as z from 'zod/mini';
import { HttpError } from './http';
import { getSupabase, openConnection } from './supabase';

/** Who sees that the user is online; the same values as the check in supabase/migrations. */
export const PRESENCE_SETTINGS = ['friends', 'chosen', 'nobody'] as const;
export type PresenceSetting = (typeof PRESENCE_SETTINGS)[number];

export interface PresenceChoice {
  setting: PresenceSetting;
  /** Only chosen friends may see the status, also when it is hidden now and shown again later. */
  onlyChosen: boolean;
  /** Friends who see the status when the setting is 'chosen'. */
  chosen: string[];
}

export interface OwnPresence extends PresenceChoice {
  /** The channel to track on. A new one after every change that takes the right from someone. */
  topic: string;
}

/** A friend whose status the user may see, and the channel where it is. */
export interface PresenceFriend {
  id: string;
  topic: string;
}

const ownPresenceSchema = z.array(
  z.object({ presence: z.enum(PRESENCE_SETTINGS), topic: z.string() })
);
// Optional: the site may be deployed a few minutes earlier than the database.
const onlyChosenSchema = z.array(z.object({ presence_only_chosen: z.optional(z.boolean()) }));
const chosenSchema = z.array(z.object({ friend_id: z.string() }));
const presenceFriendsSchema = z.array(z.object({ id: z.string(), topic: z.string() }));

export class PresenceError extends HttpError {
  constructor(status: number, message: string) {
    super(status, message);
    this.name = 'PresenceError';
  }
}

interface Result {
  data: unknown;
  error: { message: string } | null;
  status: number;
}

function unwrap({ data, error, status }: Result): unknown {
  if (error) throw new PresenceError(status, error.message);
  return data;
}

export async function loadOwnPresence(me: string): Promise<OwnPresence> {
  const supabase = await getSupabase();
  const [own, chosen, profile] = await Promise.all([
    supabase.rpc('own_presence'),
    supabase.from('presence_chosen').select('friend_id').eq('owner_id', me),
    // All columns: naming one that isn't there yet would fail.
    supabase.from('profiles').select('*').eq('id', me)
  ]);
  const [row] = ownPresenceSchema.parse(unwrap(own));
  // Expected, so not a PresenceError, which is reported: the account was deleted on another device.
  if (!row) throw new HttpError(404, 'The profile is gone');
  const friends = chosenSchema.parse(unwrap(chosen)).map(choice => choice.friend_id);
  const [remembered] = onlyChosenSchema.parse(unwrap(profile));
  return {
    setting: row.presence,
    topic: row.topic,
    chosen: friends,
    onlyChosen:
      remembered?.presence_only_chosen ?? (row.presence === 'chosen' || friends.length > 0)
  };
}

/** Saves the setting with its chosen friends; anyone who isn't a friend is left out. */
export async function savePresence(presence: PresenceChoice): Promise<void> {
  const supabase = await getSupabase();
  unwrap(
    await supabase.rpc('set_presence', {
      visibility: presence.setting,
      // Kept while the status is hidden, for when it is shown again.
      chosen: presence.setting === 'friends' ? [] : presence.chosen,
      only_chosen: presence.onlyChosen
    })
  );
}

/** Friends whose status the user may see. Both have to allow it. */
export async function loadPresenceFriends(): Promise<PresenceFriend[]> {
  const supabase = await getSupabase();
  return presenceFriendsSchema.parse(unwrap(await supabase.rpc('presence_friends')));
}

interface JoinOptions {
  onSync?: (channel: RealtimeChannel) => void;
  onJoined?: (channel: RealtimeChannel) => void;
}

function joinChannel(
  supabase: SupabaseClient,
  topic: string,
  person: string,
  { onSync, onJoined }: JoinOptions
): RealtimeChannel {
  const channel = supabase.channel(topic, {
    // Every tab of a person tracks under their id, so several tabs count once.
    config: { private: true, presence: { key: person } }
  });
  // Before subscribe(): only a channel with a presence listener joins as presence, and the
  // policies on realtime.messages allow nothing else.
  channel.on('presence', { event: 'sync' }, () => onSync?.(channel));
  channel.subscribe(status => {
    if (status === 'SUBSCRIBED') onJoined?.(channel);
  });
  return channel;
}

/**
 * Channels still leaving. supabase-js hands back a channel with the same topic while it leaves, and
 * a new listener on it would be lost with it, so a new start waits for them.
 */
let leaving: Promise<unknown> = Promise.resolve();

/**
 * Realtime allows 100 channels per connection. The main one also carries the user's own channel and
 * the chat; the rest of the friends get connections of their own. private.presence_friends() returns
 * no more than fit into three.
 */
export const MAIN_CONNECTION_FRIENDS = 90;
export const EXTRA_CONNECTION_FRIENDS = 100;
/** Per connection. The whole project may join 100 channels a second. */
export const JOINS_PER_SECOND = 30;

type Join = (supabase: SupabaseClient) => RealtimeChannel;

interface StartOptions {
  /** A connection of its own, closed on stop, instead of the main one. */
  isExtra?: boolean;
}

/** Errors are swallowed: a status that can't be shown is no reason to bother anyone. */
function start(joins: readonly Join[], { isExtra = false }: StartOptions = {}): () => void {
  let isStopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let client: SupabaseClient | undefined;
  const channels: RealtimeChannel[] = [];
  const joinNext = (supabase: SupabaseClient) => {
    const next = joins.slice(channels.length, channels.length + JOINS_PER_SECOND);
    channels.push(...next.map(join => join(supabase)));
    if (channels.length < joins.length) timer = setTimeout(() => joinNext(supabase), 1000);
  };
  (isExtra ? openConnection() : getSupabase())
    .then(async supabase => {
      if (!isExtra) await leaving;
      if (isStopped) return;
      client = supabase;
      joinNext(supabase);
    })
    .catch(() => {
      // Not loaded: then nothing is shown or sent, and the account pages report the failure.
    });
  return () => {
    isStopped = true;
    clearTimeout(timer);
    const removed = channels.map(channel => client?.removeChannel(channel));
    if (isExtra) void Promise.allSettled(removed).then(() => client?.realtime.disconnect());
    else leaving = Promise.allSettled([leaving, ...removed]);
  };
}

/**
 * Marks the user online while this runs. Nothing is sent except being there: the payload is empty,
 * and when the last tab leaves, Realtime forgets it.
 */
export function trackPresence(me: string, topic: string): () => void {
  return start([
    supabase =>
      joinChannel(supabase, topic, me, {
        onJoined: channel => {
          void channel.track({});
        }
      })
  ]);
}

/** Calls back with the friends who are online now, every time that changes. */
export function watchPresence(
  friends: readonly PresenceFriend[],
  onChange: (online: ReadonlySet<string>) => void
): () => void {
  const online = new Set<string>();
  const joins = friends.map(
    ({ id, topic }): Join =>
      supabase =>
        joinChannel(supabase, topic, id, {
          onSync: channel => {
            const isOnline = Object.hasOwn(channel.presenceState(), id);
            if (isOnline === online.has(id)) return;
            if (isOnline) online.add(id);
            else online.delete(id);
            onChange(new Set(online));
          }
        })
  );
  const stops = [start(joins.slice(0, MAIN_CONNECTION_FRIENDS))];
  for (let at = MAIN_CONNECTION_FRIENDS; at < joins.length; at += EXTRA_CONNECTION_FRIENDS) {
    stops.push(start(joins.slice(at, at + EXTRA_CONNECTION_FRIENDS), { isExtra: true }));
  }
  return () => stops.forEach(stop => stop());
}

/** Calls back with the signed-in user's id, or null, now and after every change. */
export function watchSignedInUser(onChange: (me: string | null) => void): () => void {
  let isStopped = false;
  let unsubscribe: (() => void) | undefined;
  getSupabase()
    .then(async supabase => {
      const { data } = await supabase.auth.getSession();
      if (isStopped) return;
      onChange(data.session?.user.id ?? null);
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        onChange(session?.user.id ?? null);
      });
      unsubscribe = () => listener.subscription.unsubscribe();
    })
    .catch(() => {
      // Not loaded: nobody counts as online here.
    });
  return () => {
    isStopped = true;
    unsubscribe?.();
  };
}
