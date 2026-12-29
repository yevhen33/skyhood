// The sections of the News page that admins open (#387): their own news, and headlines from the feeds
// of other sites. Not a function: Vercel skips files that start with an underscore.
import * as z from 'zod/mini';
import {
  newsPostSchema,
  newsSectionSchema,
  type NewsHeadline,
  type NewsResponse
} from '../src/lib/newsSchema.js';

const DATABASE_TIMEOUT_MS = 2000;
const FEED_TIMEOUT_MS = 4000;
/** Characters. Large feeds have a few hundred thousand. */
const MAX_FEED_LENGTH = 1_500_000;
const MAX_ENTRY_LENGTH = 50_000;
const MAX_ENTRIES = 50;
const HEADLINES_PER_FEED = 5;
const MAX_TITLE_LENGTH = 200;
const MAX_RAW_TITLE_LENGTH = 2000;
const MAX_LINKS = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
const HEADLINE_DAYS = 60;

const FEED_HEADERS = {
  'User-Agent': 'Skyhood (+https://github.com/yevhen33/skyhood)',
  Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8'
};

const databaseSchema = z.object({
  sections: z.array(newsSectionSchema),
  posts: z.array(newsPostSchema),
  feeds: z.array(
    z.object({ id: z.number(), section: z.string(), name: z.string(), url: z.string() })
  )
});
type Feed = z.infer<typeof databaseSchema>['feeds'][number];

type SectionNews = Required<Pick<NewsResponse, 'sections' | 'posts' | 'headlines' | 'brokenFeeds'>>;
export const NO_SECTION_NEWS: SectionNews = {
  sections: [],
  posts: [],
  headlines: [],
  brokenFeeds: []
};

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  ndash: '–',
  mdash: '—',
  laquo: '«',
  raquo: '»',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”'
};

function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (all, dec, hex, name) => {
    if (name) return ENTITIES[String(name).toLowerCase()] ?? all;
    const code = dec ? Number(dec) : parseInt(String(hex), 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

/**
 * The text of the first `<name>` in the entry. By indexes: a pattern would look for the end again from
 * every start, which is slow on a broken feed.
 */
function tagText(entry: string, name: string): string | undefined {
  const lower = entry.toLowerCase();
  let start = lower.indexOf(`<${name}`);
  // Not <titles> for <title>.
  while (start >= 0 && !/[\s>]/.test(entry.charAt(start + name.length + 1))) {
    start = lower.indexOf(`<${name}`, start + 1);
  }
  const open = start < 0 ? -1 : entry.indexOf('>', start);
  const end = open < 0 ? -1 : lower.indexOf(`</${name}`, open);
  if (end < 0) return undefined;
  const inside = entry.slice(open + 1, end).trim();
  return inside.startsWith('<![CDATA[') && inside.endsWith(']]>')
    ? inside.slice(9, -3)
    : decodeEntities(inside);
}

/** A title may hold HTML, once more encoded. The app shows it as text in any case. */
function plainTitle(title: string): string {
  const text = decodeEntities(title.slice(0, MAX_RAW_TITLE_LENGTH).replace(/<[^<>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > MAX_TITLE_LENGTH ? `${text.slice(0, MAX_TITLE_LENGTH - 1).trim()}…` : text;
}

function entryLink(entry: string): string | undefined {
  const links = entry
    .split(/<link(?=\s)/i, MAX_LINKS)
    .slice(1)
    .map(rest => {
      const attributes = rest.slice(0, rest.indexOf('>') + 1);
      return {
        href: /\shref\s?=\s?["']([^"']*)["']/i.exec(attributes)?.[1],
        rel: /\srel\s?=\s?["']([^"']*)["']/i.exec(attributes)?.[1] ?? 'alternate'
      };
    });
  const atom = links.find(({ href, rel }) => href && rel === 'alternate')?.href;
  const link = (atom === undefined ? tagText(entry, 'link') : decodeEntities(atom))?.trim();
  if (!link) return undefined;
  try {
    const url = new URL(link.replace(/^http:/i, 'https:'));
    return url.protocol === 'https:' ? url.href : undefined;
  } catch {
    // Not an address: the entry has nothing to lead to.
    return undefined;
  }
}

/** The headlines of an RSS or Atom feed, the newest first. Throws when it isn't a feed. */
export function parseFeed(
  xml: string,
  now: number
): Pick<NewsHeadline, 'title' | 'url' | 'time'>[] {
  if (!/<(?:rss|feed|rdf:RDF)[\s>]/i.test(xml.slice(0, 5000))) throw new Error('Not a feed');
  const entries = xml
    .split(/<(?:item|entry)(?=[\s>])/i, MAX_ENTRIES + 1)
    .slice(1)
    .map(rest => rest.slice(0, MAX_ENTRY_LENGTH).split(/<\/(?:item|entry)\s*>/i, 1)[0] ?? '');
  return entries
    .flatMap(entry => {
      const title = plainTitle(tagText(entry, 'title') ?? '');
      const url = entryLink(entry);
      const date = ['pubdate', 'published', 'updated', 'dc:date']
        .map(name => Date.parse(tagText(entry, name)?.trim() ?? ''))
        .find(time => !Number.isNaN(time));
      if (!title || !url || date === undefined) return [];
      if (now - date > HEADLINE_DAYS * DAY_MS || date - now > DAY_MS) return [];
      return [{ title, url, time: new Date(Math.min(date, now)).toISOString() }];
    })
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, HEADLINES_PER_FEED);
}

/** Stops at the size limit instead of reading whatever the site sends. */
async function readText(response: Response): Promise<string> {
  const charset = /charset="?([\w-]+)/i.exec(response.headers.get('Content-Type') ?? '')?.[1];
  const chunks: Uint8Array[] = [];
  let length = 0;
  const reader = response.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > MAX_FEED_LENGTH) {
      await reader.cancel();
      throw new Error('The feed is too large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  const declared = /^[^>]*encoding=["']([\w-]+)/i.exec(
    new TextDecoder().decode(bytes.subarray(0, 200))
  )?.[1];
  return new TextDecoder(charset ?? declared ?? 'utf-8').decode(bytes);
}

async function fetchFeed({ url, section, name }: Feed, now: number): Promise<NewsHeadline[]> {
  // Only from the address that an admin has added: a redirect could lead anywhere.
  const response = await fetch(url, {
    headers: FEED_HEADERS,
    redirect: 'error',
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  const headlines = parseFeed(await readText(response), now);
  return headlines.map(headline => ({ ...headline, section, source: name }));
}

/** Without Supabase there are no sections. */
export async function loadSectionNews(now: number): Promise<SectionNews> {
  const { VITE_SUPABASE_URL: base, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  if (!base || !key) return NO_SECTION_NEWS;
  const response = await fetch(`${base}/rest/v1/rpc/public_news`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(DATABASE_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Sections failed with status ${response.status}`);
  const { sections, posts, feeds } = databaseSchema.parse(await response.json());

  const brokenFeeds: number[] = [];
  const headlines = await Promise.all(
    feeds.map(feed =>
      fetchFeed(feed, now).catch((error: unknown) => {
        console.error(`News feed failed: ${feed.url}`, error);
        brokenFeeds.push(feed.id);
        return [];
      })
    )
  );
  const all = headlines.flat().sort((a, b) => b.time.localeCompare(a.time));
  const filled = new Set([...posts, ...all].map(({ section }) => section));
  return {
    sections: sections.filter(({ slug }) => filled.has(slug)),
    posts,
    headlines: all,
    brokenFeeds
  };
}
