import 'server-only';
import type { InboxTab } from './inbox';
import { createClient } from './supabase/server';

const MAX_MESSAGES = 200;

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

/** Row-level security gives the messages to admins only; anyone else gets an empty list. */
export async function loadMessages(status: InboxTab): Promise<ContactMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('contact_messages')
    .select('id, kind, name, email, rating, body, status, kept, created_at')
    .eq('status', status)
    .order('created_at', { ascending: false })
    .limit(MAX_MESSAGES)
    .returns<MessageRecord[]>();
  if (error) throw new Error(`Loading messages failed: ${error.code}`);
  return data.map(({ created_at: createdAt, ...rest }) => ({ ...rest, createdAt }));
}

export async function countNewMessages(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from('contact_messages')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'new');
  if (error) {
    // Only a badge: the page itself shows the failure.
    console.error('Counting messages failed', error.code);
    return 0;
  }
  return count ?? 0;
}
