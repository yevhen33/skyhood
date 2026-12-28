import { onlineManager, QueryCache, QueryClient, type Query } from '@tanstack/react-query';
import { reportError } from '../lib/monitoring';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import {
  removeOldestQuery,
  type PersistQueryClientOptions
} from '@tanstack/react-query-persist-client';
import { CURRENT_PLACE_QUERY_KEY } from '../hooks/queries';
import { HttpError, InvalidResponseError, isNetworkError, isTimeout } from '../api/http';

function isPermanentFailure(error: Error): boolean {
  if (error instanceof HttpError) return error.status >= 400 && error.status < 500;
  return error instanceof InvalidResponseError;
}

/** No connection, a rate limit, or the database is down or paused (540). */
const EXPECTED_STATUSES = new Set([0, 429, 502, 503, 504, 540]);
const DATABASE_ERRORS = new Set([
  'AccountError',
  'PeopleError',
  'AlertsError',
  'PresenceError',
  'NewsletterError'
]);

/**
 * Worth a report: the API changed shape (InvalidResponseError), the database gave an answer we
 * have no text for, or our own code threw.
 * Other HTTP errors (bad ids, upstream outages), network failures and cancellations are expected.
 */
export function isUnexpectedQueryError(error: Error): boolean {
  if (error instanceof InvalidResponseError) return true;
  // The database said something we have no answer for: a broken policy or function, say.
  // Known answers, rate limits and lost connections (status 0) are expected.
  // By name: importing the classes would pull the account code into the first bundle.
  if (error instanceof HttpError && DATABASE_ERRORS.has(error.name)) {
    // Without a code there are no known answers.
    const isKnown = 'code' in error && error.code !== 'failed';
    return !isKnown && !EXPECTED_STATUSES.has(error.status);
  }
  if (error instanceof HttpError) return false;
  if (error.name === 'AbortError' || error.name === 'CancelledError') return false;
  if (isNetworkError(error)) return false;
  return true;
}

export function createQueryClient(): QueryClient {
  // React Query assumes "online" until the first offline event; start from the real state.
  if (typeof navigator !== 'undefined') onlineManager.setOnline(navigator.onLine);

  // Some queries repeat every minute: the same failure is told once until the page is loaded again.
  const reported = new Set<string>();

  return new QueryClient({
    queryCache: new QueryCache({
      onError: (error, query) => {
        if (!isUnexpectedQueryError(error)) return;
        // Only the key's root ("forecast", "place"…): the rest holds coordinates and search text.
        const root = String(query.queryKey[0]);
        const failure = `${root} ${error.name} ${error.message}`;
        if (reported.has(failure)) return;
        reported.add(failure);
        reportError('Query failed', error, { query: root });
      }
    }),
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        // Kept as long as the persisted copy, so a restored forecast isn't garbage-collected.
        gcTime: PERSIST_MAX_AGE_MS,
        // Client errors (bad id, bad query) and malformed payloads won't fix themselves;
        // only retry network/5xx failures. A request that hung has already kept people waiting.
        retry: (failureCount, error) =>
          !isPermanentFailure(error) && failureCount < (isTimeout(error) ? 1 : 2)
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
  'usual-temperature',
  'news',
  'space-weather',
  CURRENT_PLACE_QUERY_KEY[0]
]);

/** Failures that pass by themselves: a later visit asks the browser again. */
const PASSING_LOCATION_FAILURES = new Set<unknown>(['timeout', 'unavailable']);

function isPassingLocationFallback(data: unknown): boolean {
  return (
    typeof data === 'object' &&
    data !== null &&
    'fallbackReason' in data &&
    PASSING_LOCATION_FAILURES.has(data.fallbackReason)
  );
}

export function shouldPersistQuery(
  query: Pick<Query, 'queryKey'> & { state: { status: string; data?: unknown } }
): boolean {
  if (query.state.status !== 'success' || !PERSISTED_QUERY_ROOTS.has(query.queryKey[0])) {
    return false;
  }
  // A slow GPS once must not keep the default city on every visit after it.
  return !(
    query.queryKey[0] === CURRENT_PLACE_QUERY_KEY[0] && isPassingLocationFallback(query.state.data)
  );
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
