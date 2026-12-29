import 'server-only';
import { readWebUrl } from './env';
import { parseBrokenFeeds, parseFeed, type FeedEvent } from './newsFeed';
import { createClient } from './supabase/server';

const FEED_TIMEOUT_MS = 8000;

export interface NewsDecision {
  eventId: string;
  decision: 'hidden' | 'pinned';
  title: string;
  reason: string;
  createdAt: string;
  decidedBy: string | null;
}

/** The News page as people see it now: the CDN keeps it for 15 minutes, up to 75 with few visitors. */
export async function loadFeed(): Promise<FeedEvent[]> {
  return parseFeed(await fetchNews());
}

/** Feeds of other sites that didn't answer when the page was made. */
export async function loadBrokenFeeds(): Promise<Set<number>> {
  if (!readWebUrl()) return new Set();
  return parseBrokenFeeds(await fetchNews());
}

async function fetchNews(): Promise<unknown> {
  const base = readWebUrl();
  if (!base) throw new Error('SKYHOOD_WEB_URL is not set');
  const response = await fetch(`${base}/api/news`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(FEED_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`/api/news answered ${response.status}`);
  return response.json();
}

interface DecisionRecord {
  event_id: string;
  decision: 'hidden' | 'pinned';
  title: string;
  reason: string;
  created_at: string;
  decided_by: string | null;
}

export async function loadDecisions(): Promise<NewsDecision[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('news_decisions')
    .select('event_id, decision, title, reason, created_at, decided_by')
    .order('created_at', { ascending: false })
    .returns<DecisionRecord[]>();
  if (error) throw new Error(`Loading news decisions failed: ${error.code}`);
  const staffIds = [...new Set(data.flatMap(row => (row.decided_by ? [row.decided_by] : [])))];
  const names = new Map<string, string>();
  if (staffIds.length > 0) {
    const profiles = await supabase
      .from('profiles')
      .select('id, display_name, username')
      .in('id', staffIds)
      .returns<{ id: string; display_name: string | null; username: string | null }[]>();
    if (profiles.error) throw new Error(`Loading staff names failed: ${profiles.error.code}`);
    for (const p of profiles.data) names.set(p.id, p.display_name ?? p.username ?? '');
  }
  return data.map(row => ({
    eventId: row.event_id,
    decision: row.decision,
    title: row.title,
    reason: row.reason,
    createdAt: row.created_at,
    decidedBy: row.decided_by ? (names.get(row.decided_by) ?? null) : null
  }));
}
