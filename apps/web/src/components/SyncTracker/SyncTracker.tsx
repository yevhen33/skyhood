import { useEffect, useState } from 'react';
import { HttpError } from '../../api/http';
import { watchSignedInUser } from '../../api/presence';
import { hasStoredSession } from '../../lib/accounts';
import { hasSameIds, hasSameUnits } from '../../lib/mergeSynced';
import { reportError } from '../../lib/monitoring';
import { syncNow } from '../../lib/sync';
import { PLACES_STORAGE_KEY, usePlacesStore } from '../../store/placesStore';
import { forgetSync, SYNC_STORAGE_KEY, useSyncStatus, useSyncStore } from '../../store/syncStore';
import { UNITS_STORAGE_KEY, useUnitsStore } from '../../store/unitsStore';

/** Several changes in a row, such as moving a city up, are saved together. */
const SAVE_DELAY_MS = 2000;
const RETRY_MS = 60_000;
/** No answer, a session that ran out, a slow network, busy other devices, too many requests. */
const PASSING_STATUSES = new Set([0, 401, 408, 409, 429]);

/** Another tab has changed them: otherwise this one would write its old list over the new one. */
const STORES = new Map<string | null, { persist: { rehydrate: () => unknown } }>([
  [PLACES_STORAGE_KEY, usePlacesStore],
  [UNITS_STORAGE_KEY, useUnitsStore],
  [SYNC_STORAGE_KEY, useSyncStore]
]);

/** The tab where something changes also syncs it: only that one knows whether it can be undone. */
let isFromOtherTab = false;

/** Syncs at the start, on coming back to the tab, and after every change here. Returns a stop. */
function keepInSync(me: string): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isStopped = false;
  let hasReported = false;

  const run = (): void => {
    clearTimeout(timer);
    // A tab in the background or without a network does it once it is back.
    if (isStopped || document.visibilityState !== 'visible' || !navigator.onLine) return;
    // While a removed city can be put back, its place in the account stays free for it.
    if (usePlacesStore.getState().lastRemoved) return;
    syncNow(me).then(
      () => useSyncStatus.setState({ isRefused: false }),
      (error: unknown) => {
        // Nothing is lost: the changes stay on this device.
        const status = error instanceof HttpError ? error.status : null;
        const isPassing = status !== null && PASSING_STATUSES.has(status);
        const isRefused = status !== null && status >= 400 && status < 500 && !isPassing;
        useSyncStatus.setState({ isRefused });
        // 403: a suspended account.
        if (!hasReported && !isPassing && status !== 403) {
          hasReported = true;
          reportError('Failed to sync cities', error);
        }
        // The same request would be refused again: the next change or visit tries it.
        if (!isStopped && !isRefused) schedule(RETRY_MS);
      }
    );
  };
  const schedule = (delay: number): void => {
    clearTimeout(timer);
    timer = setTimeout(run, delay);
  };
  const stopPlaces = usePlacesStore.subscribe(({ favorites, lastRemoved }, before) => {
    const ids = favorites.map(({ id }) => id);
    const idsBefore = before.favorites.map(({ id }) => id);
    if (isFromOtherTab) return;
    const isUndoOver = before.lastRemoved !== null && lastRemoved === null;
    if (isUndoOver || !hasSameIds(ids, idsBefore)) schedule(SAVE_DELAY_MS);
  });
  const stopUnits = useUnitsStore.subscribe((units, before) => {
    if (!isFromOtherTab && !hasSameUnits(units, before)) schedule(SAVE_DELAY_MS);
  });
  document.addEventListener('visibilitychange', run);
  window.addEventListener('online', run);
  run();
  return () => {
    isStopped = true;
    clearTimeout(timer);
    stopPlaces();
    stopUnits();
    document.removeEventListener('visibilitychange', run);
    window.removeEventListener('online', run);
  };
}

/** Keeps the favorite cities and units the same on the devices of a person who has turned it on. */
export default function SyncTracker(): null {
  const [me, setMe] = useState<string | null>();
  useEffect(() => watchSignedInUser(setMe), []);
  const userId = useSyncStore(state => state.userId);

  // Also while the sync is off here: another tab may have just turned it on.
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent): void => {
      isFromOtherTab = true;
      try {
        void STORES.get(key)?.persist.rehydrate();
      } finally {
        isFromOtherTab = false;
      }
    };
    window.addEventListener('storage', onStorage);
    // What has changed before this tab began to listen.
    for (const store of STORES.values()) void store.persist.rehydrate();
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Signed out, or someone else has signed in: what is changed here now isn't for that account.
  useEffect(() => {
    if (me === undefined || userId === null || userId === me) return;
    // Without a network an old session can't be renewed, and no one has signed out.
    if (me !== null || !hasStoredSession()) forgetSync();
  }, [me, userId]);

  useEffect(() => {
    if (me && userId === me) return keepInSync(me);
  }, [me, userId]);

  return null;
}
