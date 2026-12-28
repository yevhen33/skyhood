import 'server-only';
import type { InboxTab } from './inbox';
import { createClient } from './supabase/server';

const PAGE_SIZE = 50;

export interface ContactMessage {
  id: number;
  kind: 'feedback' | 'idea';
  name: string;
  email: string | null;
  rating: string | null;
  body: string | null;
  status: InboxTab;
  kept: boolean;
  createdAt: string;
}

interface MessageRecord {
  id: number;
  kind: 'feedback' | 'idea';
  name: string;
  email: string | null;
  rating: string | null;
  body: string | null;
  status: InboxTab;
  kept: boolean;
  created_at: string;
}

export interface MessagePage {
  messages: ContactMessage[];
  /** The id to continue from, when there are older messages. */
  nextBefore: number | null;
}

/**
 * One page of a tab, newest first. Row-level security gives the messages to admins only; anyone else
 * gets an empty list.
 */
export async function loadMessages(status: InboxTab, before: number | null): Promise<MessagePage> {
  const supabase = await createClient();
  let query = supabase
    .from('contact_messages')
    .select('id, kind, name, email, rating, body, status, kept, created_at')
    .eq('status', status)
    .order('id', { ascending: false })
    .limit(PAGE_SIZE + 1);
  if (before !== null) query = query.lt('id', before);
  const { data, error } = await query.returns<MessageRecord[]>();
  if (error) throw new Error(`Loading messages failed: ${error.code}`);
  const page = data.slice(0, PAGE_SIZE);
  return {
    messages: page.map(({ created_at: createdAt, ...rest }) => ({ ...rest, createdAt })),
    nextBefore: data.length > PAGE_SIZE ? (page.at(-1)?.id ?? null) : null
  };
}

export async function countNewMessages(): Promise<number | null> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from('contact_messages')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'new');
  if (error) {
    // Only a badge: the page itself shows the failure.
    console.error('Counting messages failed', error.code);
    return null;
  }
  // Null without an error: an empty 404 answer, which is not "no messages".
  return count;
}
