import * as z from 'zod/mini';
import type { Language } from '../i18n/languages.js';

export const AUDIENCES = ['everyone', 'friends', 'invited'] as const;
/** `all` has the latest activity first, `discussed` the most answered of the last 30 days. */
export const SCOPES = ['all', 'discussed', 'friends', 'mine'] as const;
/** The lists that don't need an account. */
export const OPEN_SCOPES = ['all', 'discussed'] as const;

// The same limits as the checks in supabase/migrations.
export const TITLE_LENGTH = { min: 3, max: 120 };
export const MAX_THREAD_LENGTH = 5000;
export const MAX_REPLY_LENGTH = 3000;
export const MAX_INVITED = 50;
export const SECTION_NAME_LENGTH = { min: 2, max: 40 };
export const MAX_SECTION_DESCRIPTION = 500;

const authorShape = {
  // Without an account one sees neither this nor the username.
  author_id: z.nullable(z.string()),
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
  /** The address of the section. */
  topic: z.string(),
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
export const sectionsSchema = z.array(
  z.object({
    slug: z.string(),
    name_en: z.string(),
    name_uk: z.string(),
    name_ru: z.string(),
    /** Its conversations stay, but nothing new can be started. */
    closed: z.boolean(),
    /** How many of its conversations this person can read. */
    threads: z.number()
  })
);
export const suggestionsSchema = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    description: z.string(),
    status: z.enum(['waiting', 'opened', 'declined']),
    answer: z.nullable(z.string()),
    section: z.nullable(z.string())
  })
);
export const weekSchema = z.array(
  z.object({ id: z.string(), title: z.string(), replies: z.number() })
);

export type ForumSection = z.output<typeof sectionsSchema>[number];
export type Suggestion = z.output<typeof suggestionsSchema>[number];
export type Audience = (typeof AUDIENCES)[number];
export type Scope = (typeof SCOPES)[number];

export function isOpenScope(scope: Scope): scope is (typeof OPEN_SCOPES)[number] {
  return OPEN_SCOPES.some(open => open === scope);
}

export type ForumThread = z.output<typeof threadsSchema>[number];
export type ForumReply = z.output<typeof repliesSchema>[number];
export type WeekThread = z.output<typeof weekSchema>[number];
export type ForumAuthor = Pick<ForumReply, 'author_id' | 'username' | 'display_name' | 'avatar'>;

/** The author in the shape of the people lists. */
export function authorOf({ author_id, username, display_name, avatar }: ForumAuthor) {
  return { id: author_id ?? '', username, display_name, avatar };
}

/** Guests don't get the username of an author without a name. */
export function authorName(
  { display_name, username }: Pick<ForumAuthor, 'display_name' | 'username'>,
  nameless: string
): string {
  return display_name ?? username ?? nameless;
}

export function sectionName(section: ForumSection, language: Language): string {
  return section[`name_${language}`];
}
