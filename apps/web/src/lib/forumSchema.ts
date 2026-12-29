import * as z from 'zod/mini';

export const TOPICS = ['weather', 'travel', 'garden', 'skyhood'] as const;
export const AUDIENCES = ['everyone', 'friends', 'invited'] as const;
export const SCOPES = ['all', 'friends', 'mine'] as const;

// The same limits as the checks in supabase/migrations.
export const TITLE_LENGTH = { min: 3, max: 120 };
export const MAX_THREAD_LENGTH = 5000;
export const MAX_REPLY_LENGTH = 3000;
export const MAX_INVITED = 50;

const authorShape = {
  author_id: z.string(),
  username: z.nullable(z.string()),
  display_name: z.nullable(z.string()),
  avatar: z.nullable(z.string()),
  mine: z.boolean()
};

const contentShape = {
  id: z.string(),
  body: z.string(),
  // As the database writes it: the next page starts exactly there, down to the microsecond.
  created_at: z.string(),
  edited_at: z.nullable(z.string()),
  hidden: z.boolean(),
  hearts: z.number(),
  hearted: z.boolean()
};

const threadSchema = z.object({
  ...contentShape,
  ...authorShape,
  topic: z.enum(TOPICS),
  title: z.string(),
  audience: z.enum(AUDIENCES),
  place_id: z.nullable(z.number()),
  place_name: z.nullable(z.string()),
  place_region: z.nullable(z.string()),
  place_country: z.nullable(z.string()),
  place_timezone: z.nullable(z.string()),
  place_latitude: z.nullable(z.number()),
  place_longitude: z.nullable(z.number()),
  last_activity_at: z.string(),
  replies: z.number()
});

export const threadsSchema = z.array(threadSchema);
export const repliesSchema = z.array(
  z.object({ ...contentShape, ...authorShape, parent_id: z.nullable(z.string()) })
);
export const topicCountsSchema = z.array(z.object({ topic: z.enum(TOPICS), threads: z.number() }));
export const weekSchema = z.array(
  z.object({ id: z.string(), title: z.string(), replies: z.number() })
);

export type Topic = (typeof TOPICS)[number];
export type Audience = (typeof AUDIENCES)[number];
export type Scope = (typeof SCOPES)[number];
export type ForumThread = z.output<typeof threadsSchema>[number];
export type ForumReply = z.output<typeof repliesSchema>[number];
export type WeekThread = z.output<typeof weekSchema>[number];
export type ForumAuthor = Pick<ForumReply, 'author_id' | 'username' | 'display_name' | 'avatar'>;

/** The author in the shape of the people lists. */
export function authorOf({ author_id, username, display_name, avatar }: ForumAuthor) {
  return { id: author_id, username, display_name, avatar };
}
