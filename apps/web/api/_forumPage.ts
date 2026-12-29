// The public forum as text, for bots that don't run JS, and its sitemap. Read without an account, so
// there is nothing here that a guest wouldn't see. Not a function: Vercel skips files that start with
// an underscore.
import * as z from 'zod/mini';
import { threadPath, FORUM_PATH } from '../src/config/forumPaths.js';
import { localizedPath } from '../src/config/languagePaths.js';
import { escapeHtml, jsonLdScript } from '../src/config/pageHead.js';
import type { Language } from '../src/i18n/languages.js';
import {
  authorName,
  repliesSchema,
  sectionName,
  sectionsSchema,
  threadsSchema,
  type ForumReply,
  type ForumSection,
  type ForumThread
} from '../src/lib/forumSchema.js';
import { PAGE_MESSAGES } from './_newsPage.js';

const TIMEOUT_MS = 4000;
const PREVIEW_LENGTH = 200;

export class NoThreadError extends Error {}

/** As isForumEnabled() of the app, with the variables of the server. */
export function isForumOpen(): boolean {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_FORUM_HIDDEN, VERCEL_ENV } =
    process.env;
  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_PUBLISHABLE_KEY) return false;
  // vite.config.ts hides it on the production site by default, but only in the build.
  return VERCEL_ENV === 'production' ? VITE_FORUM_HIDDEN === 'false' : VITE_FORUM_HIDDEN !== 'true';
}

async function read(name: string, values: Record<string, string> = {}): Promise<unknown> {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key = '' } = process.env;
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  // Deleted, hidden, or not for everyone: the database doesn't say which.
  if (response.status === 404 && 'thread' in values) throw new NoThreadError();
  if (!response.ok) throw new Error(`${name} failed with status ${response.status}`);
  return response.json();
}

const day = (time: string) => time.slice(0, 10);
const preview = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, PREVIEW_LENGTH);
const paragraphs = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map(part => `<p>${escapeHtml(part.trim())}</p>`)
    .join('');

interface BotPage {
  title: string;
  description: string;
  content: string;
  /** JSON-LD; the list has none. */
  data?: string;
}

function namesOf(sections: ForumSection[], language: Language): Map<string, string> {
  return new Map(sections.map(section => [section.slug, sectionName(section, language)]));
}

export async function forumList(language: Language): Promise<BotPage> {
  const text = PAGE_MESSAGES[language].forum;
  const [threads, sections] = await Promise.all([
    read('forum_feed').then(rows => threadsSchema.parse(rows)),
    read('forum_section_list').then(rows => sectionsSchema.parse(rows))
  ]);
  const names = namesOf(sections, language);
  const items = threads.map(thread => {
    const href = localizedPath(threadPath(thread.id), language);
    const details = [
      names.get(thread.topic),
      authorName(thread, text.nameless),
      day(thread.created_at),
      text.repliesCount(thread.replies)
    ].filter(Boolean);
    return `<li><h2><a href="${href}">${escapeHtml(thread.title)}</a></h2><p>${escapeHtml(details.join(' · '))}</p><p>${escapeHtml(preview(thread.body))}</p></li>`;
  });
  const open = sections.filter(({ closed }) => !closed).map(({ slug }) => names.get(slug) ?? slug);
  return {
    ...text.meta,
    content: [
      `<h1>${escapeHtml(text.meta.title)}</h1><p>${escapeHtml(text.meta.description)}</p>`,
      `<p>${escapeHtml(text.topicsTitle)}: ${escapeHtml(open.join(', '))}</p>`,
      items.length > 0
        ? `<ul>${items.join('')}</ul>`
        : `<p>${escapeHtml(text.empty.title)}. ${escapeHtml(text.empty.all)}</p>`
    ].join('')
  };
}

function postData(thread: ForumThread, replies: ForumReply[], url: string, nameless: string) {
  const author = (content: ForumThread | ForumReply) => ({
    '@type': 'Person',
    name: authorName(content, nameless)
  });
  const likes = (content: ForumThread | ForumReply) => ({
    '@type': 'InteractionCounter',
    interactionType: 'https://schema.org/LikeAction',
    userInteractionCount: content.hearts
  });
  return jsonLdScript({
    '@context': 'https://schema.org',
    '@type': 'DiscussionForumPosting',
    headline: thread.title,
    text: thread.body,
    url,
    author: author(thread),
    datePublished: thread.created_at,
    ...(thread.edited_at && { dateModified: thread.edited_at }),
    interactionStatistic: likes(thread),
    commentCount: thread.replies,
    comment: replies.map(reply => ({
      '@type': 'Comment',
      text: reply.body,
      author: author(reply),
      datePublished: reply.created_at,
      interactionStatistic: likes(reply)
    }))
  });
}

export async function forumThread(
  id: string,
  language: Language,
  origin: string
): Promise<BotPage> {
  const text = PAGE_MESSAGES[language].forum;
  const [[thread], replies, sections] = await Promise.all([
    read('forum_thread', { thread: id }).then(rows => threadsSchema.parse(rows)),
    read('forum_replies', { thread: id }).then(rows => repliesSchema.parse(rows)),
    read('forum_section_list').then(rows => sectionsSchema.parse(rows))
  ]);
  if (!thread) throw new NoThreadError();
  const byline = (content: ForumThread | ForumReply, before?: string) =>
    `<p>${escapeHtml([before, authorName(content, text.nameless), day(content.created_at)].filter(Boolean).join(' · '))}</p>`;
  const city =
    thread.place_id !== null && thread.place_name !== null
      ? `<p><a href="${localizedPath(`/search/${thread.place_id}`, language)}">${escapeHtml(thread.place_name)}</a></p>`
      : '';
  return {
    title: thread.title,
    description: preview(thread.body),
    content: [
      `<article><h1>${escapeHtml(thread.title)}</h1>`,
      byline(thread, namesOf(sections, language).get(thread.topic)),
      `${paragraphs(thread.body)}${city}</article>`,
      replies.length > 0
        ? `<h2>${escapeHtml(text.repliesCount(thread.replies))}</h2><ul>${replies
            .map(reply => `<li>${byline(reply)}${paragraphs(reply.body)}</li>`)
            .join('')}</ul>`
        : '',
      `<p><a href="${localizedPath(FORUM_PATH, language)}">${escapeHtml(text.meta.title)}</a></p>`
    ].join(''),
    data: postData(
      thread,
      replies,
      origin + localizedPath(threadPath(thread.id), language),
      text.nameless
    )
  };
}

const sitemapSchema = z.array(z.object({ id: z.uuid(), last_activity_at: z.string() }));

/** The other languages of a conversation are in its own <head>. */
export async function forumSitemap(origin: string): Promise<string> {
  const threads = sitemapSchema.parse(await read('forum_sitemap'));
  const entry = (path: string, changed?: string) =>
    `  <url><loc>${origin}${path}</loc>${changed ? `<lastmod>${day(changed)}</lastmod>` : ''}</url>`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entry(FORUM_PATH, threads[0]?.last_activity_at),
    entry(localizedPath(FORUM_PATH, 'uk'), threads[0]?.last_activity_at),
    entry(localizedPath(FORUM_PATH, 'ru'), threads[0]?.last_activity_at),
    ...threads.map(({ id, last_activity_at }) => entry(threadPath(id), last_activity_at)),
    '</urlset>\n'
  ].join('\n');
}
