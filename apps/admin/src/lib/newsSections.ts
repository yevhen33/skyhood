import 'server-only';
import type { Language } from '@/i18n/language';
import { loadBrokenFeeds } from './news';
import type { SectionNames } from './sectionTabs';
import { createClient } from './supabase/server';

/** Of each section. The site shows fewer, so whatever is there can be changed here. */
const MAX_POSTS = 100;

export interface NewsPost {
  id: number;
  titles: Record<Language, string>;
  bodies: Record<Language, string>;
  url: string | null;
  createdAt: string;
}

export interface NewsFeed {
  id: number;
  name: string;
  url: string;
  termsUrl: string;
  isBroken: boolean;
}

export interface NewsSection {
  slug: string;
  names: SectionNames;
  isClosed: boolean;
  posts: NewsPost[];
  feeds: NewsFeed[];
}

interface SectionRecord {
  slug: string;
  name_en: string;
  name_uk: string;
  name_ru: string;
  closed_at: string | null;
  news_posts: PostRecord[];
}

interface PostRecord {
  id: number;
  title_en: string;
  title_uk: string;
  title_ru: string;
  body_en: string;
  body_uk: string;
  body_ru: string;
  url: string | null;
  created_at: string;
}

interface FeedRecord {
  id: number;
  section: string;
  name: string;
  url: string;
  terms_url: string;
}

/** Every section with its news, the newest first, and its feeds. */
export async function loadNewsSections(): Promise<NewsSection[]> {
  const supabase = await createClient();
  const [sections, feeds, broken] = await Promise.all([
    supabase
      .from('news_sections')
      .select(
        'slug, name_en, name_uk, name_ru, closed_at, news_posts(id, title_en, title_uk, title_ru, body_en, body_uk, body_ru, url, created_at)'
      )
      .order('created_at')
      .order('created_at', { referencedTable: 'news_posts', ascending: false })
      .limit(MAX_POSTS, { referencedTable: 'news_posts' })
      .returns<SectionRecord[]>(),
    supabase
      .from('news_feeds')
      .select('id, section, name, url, terms_url')
      .order('id')
      .returns<FeedRecord[]>(),
    loadBrokenFeeds().catch((error: unknown) => {
      // Only a mark beside a feed.
      console.error('Loading broken feeds failed', error instanceof Error ? error.message : error);
      return new Set<number>();
    })
  ]);
  const failed = sections.error ?? feeds.error;
  if (failed) throw new Error(`Loading the news sections failed: ${failed.code}`);
  return (sections.data ?? []).map(section => ({
    slug: section.slug,
    names: { en: section.name_en, uk: section.name_uk, ru: section.name_ru },
    isClosed: section.closed_at !== null,
    posts: section.news_posts.map(post => ({
      id: post.id,
      titles: { en: post.title_en, uk: post.title_uk, ru: post.title_ru },
      bodies: { en: post.body_en, uk: post.body_uk, ru: post.body_ru },
      url: post.url,
      createdAt: post.created_at
    })),
    feeds: (feeds.data ?? [])
      .filter(feed => feed.section === section.slug)
      .map(({ id, name, url, terms_url: termsUrl }) => ({
        id,
        name,
        url,
        termsUrl,
        isBroken: broken.has(id)
      }))
  }));
}
