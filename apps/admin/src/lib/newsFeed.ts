/** Event types of /api/news (apps/web/src/lib/newsSchema.ts). */
export const NEWS_TYPES = ['earthquake', 'storm', 'flood', 'wildfire', 'volcano'] as const;
export type NewsType = (typeof NEWS_TYPES)[number];

/** What the panel needs of an event; the weather app's own schema checks the rest. */
export interface FeedEvent {
  id: string;
  type: NewsType;
  time: string;
  isMajor: boolean;
  url: string;
  magnitude?: number;
  name?: string;
  place?: string;
  countries?: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isType = (value: unknown): value is NewsType =>
  (NEWS_TYPES as readonly unknown[]).includes(value);
const optionalString = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined;

/** Events with a shape the panel can't read are skipped, not guessed at. */
export function parseFeed(body: unknown): FeedEvent[] {
  if (!isRecord(body) || !Array.isArray(body.events))
    throw new Error('Unexpected /api/news answer');
  return body.events.flatMap((event: unknown): FeedEvent[] => {
    if (!isRecord(event)) return [];
    const { id, type, time, isMajor, url } = event;
    if (typeof id !== 'string' || !isType(type) || typeof time !== 'string') return [];
    if (typeof url !== 'string' || !url.startsWith('https://')) return [];
    return [
      {
        id,
        type,
        time,
        isMajor: isMajor === true,
        url,
        magnitude: typeof event.magnitude === 'number' ? event.magnitude : undefined,
        name: optionalString(event.name),
        place: optionalString(event.place),
        countries: Array.isArray(event.countries)
          ? event.countries.filter((code): code is string => typeof code === 'string')
          : undefined
      }
    ];
  });
}

export function parseBrokenFeeds(body: unknown): Set<number> {
  const ids = isRecord(body) && Array.isArray(body.brokenFeeds) ? body.brokenFeeds : [];
  return new Set(ids.filter((id): id is number => typeof id === 'number'));
}

/** One line that names the event: stored with a decision, so staff recognise it later. */
export function eventTitle(event: FeedEvent, typeName: string, language: string): string {
  const countries = (event.countries ?? []).flatMap(code => {
    try {
      return [new Intl.DisplayNames([language], { type: 'region' }).of(code) ?? code];
    } catch {
      return [code];
    }
  });
  const parts =
    event.type === 'earthquake'
      ? [`${typeName} M${event.magnitude?.toFixed(1) ?? '?'}`, event.place]
      : [event.name ? `${typeName} ${event.name}` : typeName, event.place, ...countries];
  return parts
    .filter((part): part is string => Boolean(part))
    .join(' · ')
    .slice(0, 200);
}

/** Pins the feed doesn't show, usually because the event got old: they still take up a place. */
export function pinsOutsideFeed<T extends { eventId: string; decision: string }>(
  decisions: readonly T[],
  feed: readonly Pick<FeedEvent, 'id'>[]
): T[] {
  const shown = new Set(feed.map(event => event.id));
  return decisions.filter(({ decision, eventId }) => decision === 'pinned' && !shown.has(eventId));
}
