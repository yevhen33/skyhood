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
  /** Refused, timed out or lost, with the connection for example. */
  onFailed?: () => void;
}

function joinChannel(
  supabase: SupabaseClient,
  topic: string,
  person: string,
  { onSync, onJoined, onFailed }: JoinOptions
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
    else onFailed?.();
  });
  return channel;
}

/**
 * Channels still leaving. supabase-js hands back a channel with the same topic while it leaves, and
 * a new listener on it would be lost with it, so a new start waits for them.
 */
let leaving: Promise<unknown> = Promise.resolve();

/** A status that can't be shown is no reason to bother anyone, and the account pages report the rest. */
function ignoreFailure(): void {
  // Nothing is shown or sent then.
}

/** The main client, once the channels that are leaving have left. */
async function getMain(): Promise<SupabaseClient> {
  const supabase = await getSupabase();
  await leaving;
  return supabase;
}

function leave(supabase: SupabaseClient, channel: RealtimeChannel): void {
  leaving = Promise.allSettled([leaving, supabase.removeChannel(channel)]);
}

/**
 * Marks the user online while this runs. Nothing is sent except being there: the payload is empty,
 * and when the last tab leaves, Realtime forgets it.
 */
export function trackPresence(me: string, topic: string): () => void {
  let isStopped = false;
  let stop: (() => void) | undefined;
  getMain()
    .then(supabase => {
      if (isStopped) return;
      const channel = joinChannel(supabase, topic, me, {
        onJoined: joined => {
          void joined.track({});
        }
      });
      stop = () => leave(supabase, channel);
    })
    .catch(ignoreFailure);
  return () => {
    isStopped = true;
    stop?.();
  };
}

/**
 * Realtime allows 100 channels per connection. The main one also carries the user's own channel and
 * the chat; the rest of the friends get connections of their own. private.presence_friends() returns
 * no more than fit into three.
 */
export const MAIN_CONNECTION_FRIENDS = 90;
export const EXTRA_CONNECTION_FRIENDS = 100;
/** Over all connections. Everyone who uses the site shares 100 a second. */
export const JOINS_PER_SECOND = 30;

interface Connection {
  /** Its own promise for an extra one; the main client is asked for again each time. */
  getClient: () => Promise<SupabaseClient>;
  isExtra: boolean;
  capacity: number;
  topics: Set<string>;
}

interface Watched {
  id: string;
  connection: Connection;
  isJoined: boolean;
  /** Set once the channel is there. */
  stop?: () => void;
}

export interface PresenceWatch {
  /** Joins the channels that are new and leaves those that are gone. The rest stay as they are. */
  update: (friends: readonly PresenceFriend[]) => void;
  stop: () => void;
}

function openExtra(): Connection {
  const client = openConnection();
  // Handled where it is used; without this it would also count as unhandled.
  client.catch(ignoreFailure);
  return {
    getClient: () => client,
    isExtra: true,
    capacity: EXTRA_CONNECTION_FRIENDS,
    topics: new Set()
  };
}

/** Calls back with the friends who are online now, every time that changes. */
export function watchPresence(onChange: (online: ReadonlySet<string>) => void): PresenceWatch {
  const online = new Set<string>();
  const watched = new Map<string, Watched>();
  const unanswered = new Set<Watched>();
  let connections: Connection[] = [
    { getClient: getMain, isExtra: false, capacity: MAIN_CONNECTION_FRIENDS, topics: new Set() }
  ];
  let wanted: readonly PresenceFriend[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const join = ({ id, topic }: PresenceFriend) => {
    let connection = connections.find(({ topics, capacity }) => topics.size < capacity);
    if (!connection) {
      connection = openExtra();
      connections.push(connection);
    }
    const { getClient, isExtra, topics } = connection;
    topics.add(topic);
    const entry: Watched = { id, connection, isJoined: false };
    watched.set(topic, entry);
    unanswered.add(entry);
    getClient()
      .then(supabase => {
        // Not wanted any more by now.
        if (watched.get(topic) !== entry) return;
        const channel = joinChannel(supabase, topic, id, {
          onSync: synced => {
            if (watched.get(topic) !== entry) return;
            const isOnline = Object.hasOwn(synced.presenceState(), id);
            if (isOnline === online.has(id)) return;
            if (isOnline) online.add(id);
            else online.delete(id);
            onChange(new Set(online));
          },
          onJoined: () => {
            unanswered.delete(entry);
            entry.isJoined = true;
          },
          onFailed: () => {
            unanswered.delete(entry);
            // Refused: supabase-js tries again, more and more slowly. Lost: it would bring back all
            // channels in one go, so they join again through the queue.
            if (!entry.isJoined || watched.get(topic) !== entry) return;
            drop(topic, entry);
            timer ??= setTimeout(joinNext, 1000);
          }
        });
        entry.stop = () =>
          isExtra ? void supabase.removeChannel(channel) : leave(supabase, channel);
      })
      .catch(() => unanswered.delete(entry));
  };

  const joinNext = () => {
    timer = undefined;
    const next = wanted.filter(({ topic }) => !watched.has(topic)).slice(0, JOINS_PER_SECOND);
    if (next.length === 0) return;
    // Without a connection they would pile up and go out together once it is there.
    if (unanswered.size === 0) next.forEach(join);
    timer = setTimeout(joinNext, 1000);
  };

  const drop = (topic: string, entry: Watched) => {
    const { connection, stop } = entry;
    watched.delete(topic);
    unanswered.delete(entry);
    stop?.();
    connection.topics.delete(topic);
    if (!connection.isExtra || connection.topics.size > 0) return;
    connections = connections.filter(other => other !== connection);
    connection
      .getClient()
      .then(supabase => supabase.removeAllChannels().then(() => supabase.realtime.disconnect()))
      .catch(ignoreFailure);
  };

  const update = (friends: readonly PresenceFriend[]) => {
    wanted = friends;
    const topics = new Set(friends.map(friend => friend.topic));
    const ids = new Set(friends.map(friend => friend.id));
    for (const [topic, entry] of watched) if (!topics.has(topic)) drop(topic, entry);
    // Somebody who only moved to a new channel stays online until that one says otherwise.
    const gone = [...online].filter(id => !ids.has(id));
    gone.forEach(id => online.delete(id));
    if (gone.length > 0) onChange(new Set(online));
    if (timer === undefined) joinNext();
  };

  return {
    update,
    stop: () => {
      wanted = [];
      clearTimeout(timer);
      for (const [topic, entry] of watched) drop(topic, entry);
    }
  };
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
