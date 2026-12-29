import 'server-only';
import type { SectionNames, SectionTab } from './sectionTabs';
import { createClient } from './supabase/server';

const MAX_SUGGESTIONS = 100;

export interface ForumSection {
  slug: string;
  names: SectionNames;
  isClosed: boolean;
  /** Conversations the admin can read. */
  threads: number;
}

export interface SectionSuggestion {
  id: number;
  name: string;
  description: string;
  answer: string | null;
  at: string;
  author: { id: string; name: string; username: string | null };
}

interface SectionRecord {
  slug: string;
  name_en: string;
  name_uk: string;
  name_ru: string;
  closed: boolean;
  threads: number;
}

export async function loadSections(): Promise<ForumSection[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('forum_section_list');
  if (error) throw new Error(`Loading the sections failed: ${error.code}`);
  // The client has no types of the database.
  const rows: SectionRecord[] = data ?? [];
  return rows.map(({ slug, name_en: en, name_uk: uk, name_ru: ru, closed, threads }) => ({
    slug,
    names: { en, uk, ru },
    isClosed: closed,
    threads: Number(threads)
  }));
}

interface SuggestionRecord {
  id: number;
  author_id: string;
  name: string;
  description: string;
  answer: string | null;
  created_at: string;
  decided_at: string | null;
}

interface AuthorRecord {
  id: string;
  display_name: string | null;
  username: string | null;
}

/** The oldest first while they wait, the latest decision first afterwards. */
export async function loadSuggestions(
  tab: Exclude<SectionTab, 'open'>
): Promise<SectionSuggestion[]> {
  const supabase = await createClient();
  const isWaiting = tab === 'new';
  const { data, error } = await supabase
    .from('forum_suggestions')
    .select('id, author_id, name, description, answer, created_at, decided_at')
    .eq('status', isWaiting ? 'waiting' : 'declined')
    .order(isWaiting ? 'created_at' : 'decided_at', { ascending: isWaiting })
    .limit(MAX_SUGGESTIONS)
    .returns<SuggestionRecord[]>();
  if (error) throw new Error(`Loading the suggestions failed: ${error.code}`);
  if (data.length === 0) return [];

  const authors = await supabase
    .from('profiles')
    .select('id, display_name, username')
    .in('id', [...new Set(data.map(row => row.author_id))])
    .returns<AuthorRecord[]>();
  if (authors.error) throw new Error(`Loading the authors failed: ${authors.error.code}`);
  const byId = new Map(authors.data.map(author => [author.id, author]));
  return data.map(row => {
    const author = byId.get(row.author_id);
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      answer: row.answer,
      at: row.decided_at ?? row.created_at,
      author: {
        id: row.author_id,
        name: author?.display_name ?? author?.username ?? '',
        username: author?.username ?? null
      }
    };
  });
}

export async function countNewSuggestions(): Promise<number | null> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from('forum_suggestions')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'waiting');
  if (error) {
    // Only a badge: the page itself shows the failure.
    console.error('Counting suggestions failed', error.code);
    return null;
  }
  return count;
}
