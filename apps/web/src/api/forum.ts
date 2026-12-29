import {
  repliesSchema,
  threadsSchema,
  topicCountsSchema,
  weekSchema,
  type Audience,
  type ForumReply,
  type ForumThread,
  type Scope,
  type Topic,
  type WeekThread
} from '../lib/forumSchema';
import type { Place } from './types';
import { PeopleError, unwrap, type ReportReason } from './people';
import { getSupabase } from './supabase';

export const FORUM_PATH = '/account/forum';
export const NEW_THREAD_PATH = `${FORUM_PATH}/new`;
/** As many as the functions in supabase/migrations return at once. */
export const THREADS_PER_PAGE = 20;
export const REPLIES_PER_PAGE = 30;

export type ContentKind = 'thread' | 'reply';
export type ForumPlace = Place & { id: number };

export const threadPath = (id: string): string => `${FORUM_PATH}/${id}`;

/** Where the next page starts: after the last one of this page. */
export interface Cursor {
  time: string;
  id: string;
}

export async function loadFeed(
  scope: Scope,
  topic: Topic | null,
  before: Cursor | null
): Promise<ForumThread[]> {
  const supabase = await getSupabase();
  return threadsSchema.parse(
    unwrap(
      await supabase.rpc('forum_feed', {
        scope,
        only_topic: topic,
        before_time: before?.time ?? null,
        before_id: before?.id ?? null
      })
    )
  );
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function loadThread(thread: string): Promise<ForumThread> {
  // A mistyped address.
  if (!UUID.test(thread)) throw new PeopleError(404, 'not_found');
  const supabase = await getSupabase();
  const [found] = threadsSchema.parse(unwrap(await supabase.rpc('forum_thread', { thread })));
  if (!found) throw new Error('The conversation is missing from the answer');
  return found;
}

export async function loadReplies(thread: string, after: Cursor | null): Promise<ForumReply[]> {
  const supabase = await getSupabase();
  return repliesSchema.parse(
    unwrap(
      await supabase.rpc('forum_replies', {
        thread,
        after_time: after?.time ?? null,
        after_id: after?.id ?? null
      })
    )
  );
}

export async function loadTopicCounts(): Promise<Partial<Record<Topic, number>>> {
  const supabase = await getSupabase();
  const counts = topicCountsSchema.parse(unwrap(await supabase.rpc('forum_topics')));
  return Object.fromEntries(counts.map(({ topic, threads }) => [topic, threads]));
}

export async function loadWeek(): Promise<WeekThread[]> {
  const supabase = await getSupabase();
  return weekSchema.parse(unwrap(await supabase.rpc('forum_week')));
}

/** One's own replies in conversations that this person can't open any more. */
export async function loadLostReplies(): Promise<ForumReply[]> {
  const supabase = await getSupabase();
  return repliesSchema.parse(unwrap(await supabase.rpc('forum_lost_replies')));
}

export interface ThreadValues {
  topic: Topic;
  title: string;
  body: string;
  place: ForumPlace | null;
}

export interface NewThread extends ThreadValues {
  audience: Audience;
  invited: string[];
}

function toPlace(place: ForumPlace | null) {
  if (!place) return null;
  const { id, name, region, country, timezone, latitude, longitude } = place;
  return { id, name, region, country, timezone, latitude, longitude };
}

/** The id of the new conversation. */
export async function addThread({ place, ...values }: NewThread): Promise<string> {
  const supabase = await getSupabase();
  return String(
    unwrap(await supabase.rpc('add_forum_thread', { ...values, place: toPlace(place) }))
  );
}

export async function editThread(thread: string, { place, ...values }: ThreadValues) {
  const supabase = await getSupabase();
  unwrap(await supabase.rpc('edit_forum_thread', { thread, ...values, place: toPlace(place) }));
}

/** `parent` is the reply that is answered, null for an answer to the conversation itself. */
export async function addReply(thread: string, parent: string | null, body: string): Promise<void> {
  const supabase = await getSupabase();
  unwrap(await supabase.rpc('add_forum_reply', { thread, parent, body }));
}

export async function editReply(reply: string, body: string): Promise<void> {
  const supabase = await getSupabase();
  unwrap(await supabase.rpc('edit_forum_reply', { reply, body }));
}

export async function deleteContent(kind: ContentKind, id: string): Promise<void> {
  const supabase = await getSupabase();
  unwrap(
    await (kind === 'thread'
      ? supabase.rpc('delete_forum_thread', { thread: id })
      : supabase.rpc('delete_forum_reply', { reply: id }))
  );
}

export async function setHeart(kind: ContentKind, content: string, hearted: boolean) {
  const supabase = await getSupabase();
  unwrap(await supabase.rpc('set_forum_heart', { kind, content, hearted }));
}

/** The author isn't told. Moderators get a copy of the text. */
export async function reportContent(
  kind: ContentKind,
  content: string,
  reason: ReportReason,
  details: string
): Promise<void> {
  const supabase = await getSupabase();
  unwrap(await supabase.rpc('report_forum_content', { kind, content, reason, details }));
}
