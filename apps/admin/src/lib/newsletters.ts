import 'server-only';
import type { NewsletterTexts } from './newsletter';
import { createClient } from './supabase/server';

const SHOWN = 20;

export interface SentNewsletter {
  id: number;
  texts: NewsletterTexts;
  startedAt: string;
  recipients: number;
  sent: number;
}

export interface Newsletters {
  draft: NewsletterTexts | null;
  sent: SentNewsletter[];
  /** How many people would get one now. */
  subscribers: number;
}

interface NewsletterRecord {
  id: number;
  texts: NewsletterTexts;
  started_at: string | null;
  recipients: number;
  sent: number;
}

/** Row-level security gives them to admins only. */
export async function loadNewsletters(): Promise<Newsletters> {
  const supabase = await createClient();
  const [list, subscribers] = await Promise.all([
    supabase
      .from('newsletters')
      .select('id, texts, started_at, recipients, sent')
      .order('id', { ascending: false })
      .limit(SHOWN)
      .returns<NewsletterRecord[]>(),
    supabase.rpc('count_subscribers')
  ]);
  if (list.error) throw new Error(`Loading newsletters failed: ${list.error.code}`);
  if (subscribers.error) {
    throw new Error(`Counting subscribers failed: ${subscribers.error.code}`);
  }
  return {
    draft: list.data.find(item => item.started_at === null)?.texts ?? null,
    sent: list.data.flatMap(({ started_at: startedAt, ...rest }) =>
      startedAt === null ? [] : { ...rest, startedAt }
    ),
    subscribers: Number(subscribers.data)
  };
}
