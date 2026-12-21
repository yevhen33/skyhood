import { onlineManager, QueryCache, QueryClient, type Query } from '@tanstack/react-query';
import { reportError } from '../lib/monitoring';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import {
  removeOldestQuery,
  type PersistQueryClientOptions
} from '@tanstack/react-query-persist-client';
import { CURRENT_PLACE_QUERY_KEY } from '../hooks/queries';
import { HttpError, InvalidResponseError } from '../api/http';

function isPermanentFailure(error: Error): boolean {
  if (error instanceof HttpError) return error.status >= 400 && error.status < 500;
  return error instanceof InvalidResponseError;
}

/**
 * Worth a report: the API changed shape (InvalidResponseError) or our own code threw.
 * HTTP errors (bad ids, upstream outages), network failures and cancellations are expected.
 */
export function isUnexpectedQueryError(error: Error): boolean {
  if (error instanceof InvalidResponseError) return true;
  if (error instanceof HttpError) return false;
  if (error.name === 'AbortError' || error.name === 'CancelledError') return false;
  // fetch() rejects with a TypeError when the network is down or the request is blocked.
  if (error instanceof TypeError && /fetch|network|load failed/i.test(error.message)) return false;
  return true;
}

export function createQueryClient(): QueryClient {
  // React Query assumes "online" until the first offline event; start from the real state.
  if (typeof navigator !== 'undefined') onlineManager.setOnline(navigator.onLine);

  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (!isUnexpectedQueryError(error)) return;
        // Only the key's root ("forecast", "place"…): the rest holds coordinates and search text.
        reportError('Query failed', error, { query: String(query.queryKey[0]) });
      }
    }),
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        // Kept as long as the persisted copy, so a restored forecast isn't garbage-collected.
        gcTime: PERSIST_MAX_AGE_MS,
        // Client errors (bad id, bad query) and malformed payloads won't fix themselves;
        // only retry network/5xx failures.
        retry: (failureCount, error) => !isPermanentFailure(error) && failureCount < 2
      }
    }
  });
}

export const QUERY_CACHE_STORAGE_KEY = 'skyhood:query-cache';
const PERSIST_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Data worth showing again offline or on the next visit; searches are not. */
const PERSISTED_QUERY_ROOTS = new Set<unknown>([
  'forecast',
  'air-quality',
  'place',
  'city-temperatures',
  'news',
  'space-weather',
  CURRENT_PLACE_QUERY_KEY[0]
]);

export function shouldPersistQuery(
  query: Pick<Query, 'queryKey'> & { state: { status: string } }
): boolean {
  return query.state.status === 'success' && PERSISTED_QUERY_ROOTS.has(query.queryKey[0]);
}

export function createPersistOptions(
  storage: Storage | undefined = typeof window === 'undefined' ? undefined : window.localStorage
): Omit<PersistQueryClientOptions, 'queryClient'> {
  return {
    persister: createSyncStoragePersister({
      storage,
      key: QUERY_CACHE_STORAGE_KEY,
      // On a full quota, drop the oldest query and try again instead of failing to save.
      retry: removeOldestQuery
    }),
    maxAge: PERSIST_MAX_AGE_MS,
    buster: __BUILD_ID__,
    dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery }
  };
}
