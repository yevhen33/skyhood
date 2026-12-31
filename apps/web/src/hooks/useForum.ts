import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient
} from '@tanstack/react-query';
import {
  addReply,
  addThread,
  deleteContent,
  deleteSuggestion,
  editReply,
  editThread,
  loadFeed,
  loadLostReplies,
  loadReplies,
  loadThread,
  loadSections,
  loadSuggestions,
  loadWeek,
  REPLIES_PER_PAGE,
  setHeart,
  suggestSection,
  THREADS_PER_PAGE,
  type ContentKind,
  type Cursor,
  type NewThread,
  type ThreadValues
} from '../api/forum';
import { getCurrentWeather, type CityWeather } from '../api/openMeteo';
import { isUnexpectedQueryError } from '../app/queryClient';
import { useLanguage } from '../i18n';
import { sectionName, type ForumReply, type ForumThread, type Scope } from '../lib/forumSchema';
import { reportError } from '../lib/monitoring';
import { useUnits } from '../store/unitsStore';
import { FORECAST_REFRESH_MS } from './queries';
import { PEOPLE_QUERY_KEY } from './usePeople';

// Under the key of the people: forgotten after signing out, never written to the browser's storage, and
// read again after somebody was blocked.
const FORUM_KEY = [...PEOPLE_QUERY_KEY, 'forum'];
const FEED_KEY = [...FORUM_KEY, 'feed'];
const threadKey = (id: string) => [...FORUM_KEY, 'thread', id];
const REPLIES_KEY = [...FORUM_KEY, 'replies'];
const repliesKey = (id: string) => [...REPLIES_KEY, id];
const HEART_KEY = [...FORUM_KEY, 'heart'];

const START: Cursor | null = null;

export function useFeed(scope: Scope, topic: string | null) {
  return useInfiniteQuery({
    queryKey: [...FEED_KEY, scope, topic],
    queryFn: ({ pageParam }) => loadFeed(scope, topic, pageParam),
    initialPageParam: START,
    getNextPageParam: (page): Cursor | null => {
      // The most discussed ones are a single page.
      if (scope === 'discussed') return null;
      const last = page.at(-1);
      return last && page.length === THREADS_PER_PAGE
        ? { time: last.last_activity_at, id: last.id }
        : null;
    },
    refetchOnWindowFocus: true
  });
}

export function useThread(id: string, { enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: threadKey(id),
    queryFn: () => loadThread(id),
    enabled,
    refetchOnWindowFocus: true
  });
}

export function useReplies(thread: string) {
  return useInfiniteQuery({
    queryKey: repliesKey(thread),
    queryFn: ({ pageParam }) => loadReplies(thread, pageParam),
    initialPageParam: START,
    getNextPageParam: (page): Cursor | null => {
      // The replies below others come along, so only the ones of the first level count.
      const top = page.filter(reply => reply.parent_id === null);
      const last = top.at(-1);
      return last && top.length === REPLIES_PER_PAGE
        ? { time: last.created_at, id: last.id }
        : null;
    },
    refetchOnWindowFocus: true
  });
}

export function useSections() {
  return useQuery({ queryKey: [...FORUM_KEY, 'sections'], queryFn: loadSections });
}

/** The name of a section by its address; undefined until the sections are there. */
export function useSectionName(): (slug: string) => string | undefined {
  const language = useLanguage();
  const { data: sections } = useSections();
  return slug => {
    const section = sections?.find(section => section.slug === slug);
    return section && sectionName(section, language);
  };
}

export function useSuggestions(me: string) {
  return useQuery({ queryKey: [...FORUM_KEY, 'suggestions'], queryFn: () => loadSuggestions(me) });
}

export function useSuggestSection() {
  return useForumChange(({ name, description }: { name: string; description: string }) =>
    suggestSection(name, description)
  );
}

export function useDeleteSuggestion() {
  return useForumChange((id: number) => deleteSuggestion(id));
}

export function useWeek() {
  return useQuery({ queryKey: [...FORUM_KEY, 'week'], queryFn: loadWeek });
}

export function useLostReplies() {
  return useQuery({ queryKey: [...FORUM_KEY, 'lost'], queryFn: loadLostReplies });
}

/** `onSaved` is called even if the form is closed by then. */
function useForumChange<T, R>(change: (values: T) => Promise<R>, onSaved?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: onSaved,
    onError: error => {
      if (isUnexpectedQueryError(error)) reportError('Failed to change the forum', error);
    },
    // Not awaited: the answer is shown at once.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: FORUM_KEY });
    }
  });
}

export function useAddThread() {
  return useForumChange((values: NewThread) => addThread(values));
}

export function useEditThread(id: string) {
  return useForumChange((values: ThreadValues) => editThread(id, values));
}

export interface ReplyChange {
  body: string;
  /** The reply that is answered. */
  parent?: string;
  /** The own reply that is changed. */
  edited?: string;
}

export function useSaveReply(thread: string, onSaved: () => void) {
  return useForumChange(
    ({ body, parent, edited }: ReplyChange) =>
      edited ? editReply(edited, body) : addReply(thread, parent ?? null, body),
    onSaved
  );
}

export function useDeleteContent() {
  const queryClient = useQueryClient();
  return useForumChange(async ({ kind, id }: { kind: ContentKind; id: string }) => {
    await deleteContent(kind, id);
    // Otherwise its page would ask for it once more.
    if (kind === 'thread') {
      queryClient.removeQueries({ queryKey: threadKey(id) });
      queryClient.removeQueries({ queryKey: repliesKey(id) });
    }
  });
}

type Content = Pick<ForumThread, 'id' | 'hearted' | 'hearts'>;

function withHeart<T extends Content>(item: T, id: string, hearted: boolean): T {
  if (item.id !== id || item.hearted === hearted) return item;
  return { ...item, hearted, hearts: item.hearts + (hearted ? 1 : -1) };
}

function showHeart(queryClient: QueryClient, id: string, hearted: boolean): void {
  const inPages = <T extends Content>(data: InfiniteData<T[]> | undefined) =>
    data && {
      ...data,
      pages: data.pages.map(page => page.map(item => withHeart(item, id, hearted)))
    };
  queryClient.setQueriesData<InfiniteData<ForumThread[]>>({ queryKey: FEED_KEY }, inPages);
  queryClient.setQueriesData<InfiniteData<ForumReply[]>>({ queryKey: REPLIES_KEY }, inPages);
  queryClient.setQueryData<ForumThread>(
    threadKey(id),
    thread => thread && withHeart(thread, id, hearted)
  );
}

/** Shown at once, and taken back if the database refuses. */
export function useHeart(kind: ContentKind, id: string) {
  const queryClient = useQueryClient();
  const shownIn = kind === 'thread' ? [FEED_KEY, threadKey(id)] : [REPLIES_KEY];
  return useMutation({
    mutationKey: HEART_KEY,
    mutationFn: (hearted: boolean) => setHeart(kind, id, hearted),
    onMutate: async hearted => {
      // An answer that is on its way doesn't know the heart yet and would take it off again.
      await Promise.all(shownIn.map(queryKey => queryClient.cancelQueries({ queryKey })));
      showHeart(queryClient, id, hearted);
    },
    onError: (error, hearted) => {
      showHeart(queryClient, id, !hearted);
      if (isUnexpectedQueryError(error)) reportError('Failed to save a heart', error);
    },
    onSettled: () => {
      // The last of several quick hearts reads them all.
      if (queryClient.isMutating({ mutationKey: HEART_KEY }) > 1) return;
      for (const queryKey of [FEED_KEY, [...FORUM_KEY, 'thread'], REPLIES_KEY])
        void queryClient.invalidateQueries({ queryKey });
    }
  });
}

/** The weather right now in the cities of these conversations, by the id of the city. */
export function useThreadWeather(threads: ForumThread[]): ReadonlyMap<number, CityWeather> {
  const unit = useUnits().temperature;
  const places = new Map<number, { latitude: number; longitude: number }>();
  for (const { place_id, place_latitude, place_longitude } of threads) {
    if (place_id === null || place_latitude === null || place_longitude === null) continue;
    places.set(place_id, { latitude: place_latitude, longitude: place_longitude });
  }
  const sorted = [...places].sort(([a], [b]) => a - b);
  const { data } = useQuery({
    queryKey: [...FORUM_KEY, 'weather', unit, sorted.map(([id]) => id).join()],
    enabled: sorted.length > 0,
    staleTime: FORECAST_REFRESH_MS,
    // While the next page loads, the cities of this one keep their weather.
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const weather = await getCurrentWeather(
        sorted.map(([, place]) => place),
        unit,
        signal
      );
      return sorted.flatMap(([id], index): [number, CityWeather][] => {
        const now = weather[index];
        return now ? [[id, now]] : [];
      });
    }
  });
  return new Map(data);
}
