import {
  deleteAccountCopy,
  loadAccountCopy,
  saveAccountCopy,
  SyncConflict,
  type AccountCopy
} from '../api/sync';
import { PLACES_STORAGE_KEY, sanitizePlaces, usePlacesStore } from '../store/placesStore';
import { forgetSync, useSyncStore } from '../store/syncStore';
import { useUnitsStore } from '../store/unitsStore';
import {
  hasSameIds,
  hasSameUnits,
  mergeSynced,
  type SyncBase,
  type SyncedSettings
} from './mergeSynced';

const MAX_ATTEMPTS = 4;

const placeIdsOf = ({ places }: SyncedSettings): number[] => places.map(({ id }) => id);

function readDevice(): SyncedSettings {
  const { temperature, windSpeed, precipitation, pressure } = useUnitsStore.getState();
  return {
    places: usePlacesStore.getState().favorites,
    units: { temperature, windSpeed, precipitation, pressure }
  };
}

/** What this device and the copy had in common; nothing, when it's a new copy. */
function findBase(copy: AccountCopy | null): Pick<SyncBase, 'placeIds' | 'units'> {
  const { copyId, placeIds, units, pending } = useSyncStore.getState();
  if (!copy || copy.id !== copyId) return { placeIds: [], units: null };
  const isOwnChange =
    pending?.units &&
    hasSameIds(pending.placeIds, placeIdsOf(copy)) &&
    hasSameUnits(pending.units, copy.units);
  return isOwnChange ? pending : { placeIds, units };
}

/**
 * Whether the list has reached the storage, which may be full. The base must not name a city that is
 * missing there: after a reload it would look removed here.
 */
function isStored(ids: number[]): boolean {
  const entry = localStorage.getItem(PLACES_STORAGE_KEY);
  if (entry === null) return ids.length === 0;
  const { state } = JSON.parse(entry) as { state?: unknown };
  return hasSameIds(
    ids,
    sanitizePlaces(state).favorites.map(({ id }) => id)
  );
}

/** `isFirst`: the person has just turned it on here, so there may be no copy in the account yet. */
async function sync(me: string, isFirst: boolean): Promise<void> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const copy = await loadAccountCopy(me);
    if (!isFirst || attempt > 0) {
      // Turned off, or someone else signed in, while it was loading.
      if (useSyncStore.getState().userId !== me) return;
    }
    if (!copy && !isFirst) {
      // Turned off on another device.
      forgetSync();
      return;
    }

    const base = findBase(copy);
    const device = readDevice();
    const merged = mergeSynced(base, device, copy);
    // At once, before anything else can change them. The base comes last, and it is the copy as it is
    // now: whatever fails here or in saving, the next sync finds the same changes again.
    const mergedIds = placeIdsOf(merged);
    if (!hasSameIds(mergedIds, placeIdsOf(device)) || !isStored(mergedIds)) {
      usePlacesStore.setState({ favorites: merged.places });
    }
    if (!hasSameUnits(merged.units, device.units)) useUnitsStore.getState().setUnits(merged.units);
    useSyncStore.setState({
      userId: me,
      copyId: copy?.id ?? null,
      placeIds: copy ? placeIdsOf(copy) : [],
      units: copy?.units ?? null,
      pending: merged.upload && {
        placeIds: placeIdsOf(merged.upload),
        units: merged.upload.units
      }
    });
    if (!merged.upload) return;

    let copyId: string;
    try {
      copyId = await saveAccountCopy(merged.upload, copy?.revision ?? null);
    } catch (error) {
      if (error instanceof SyncConflict) continue;
      throw error;
    }
    if (useSyncStore.getState().userId === me) {
      const { upload } = merged;
      useSyncStore.setState({
        copyId,
        placeIds: placeIdsOf(upload),
        units: upload.units,
        pending: null
      });
    }
    return;
  }
  throw new SyncConflict('Other devices kept changing the synced settings');
}

/** One at a time: two would both start from the same copy. */
let previous: Promise<unknown> = Promise.resolve();

function inTurn(run: () => Promise<void>): Promise<void> {
  const next = previous.then(run);
  previous = next.catch(() => {});
  return next;
}

export function syncNow(me: string): Promise<void> {
  return inTurn(async () => {
    if (useSyncStore.getState().userId === me) await sync(me, false);
  });
}

/** Takes back what came from the account, unless the person has changed something since. */
function undoMerge(before: SyncedSettings): void {
  const { placeIds, units } = useSyncStore.getState();
  const now = readDevice();
  const nowIds = placeIdsOf(now);
  const beforeIds = placeIdsOf(before);
  const isOnlyMerged =
    beforeIds.every(id => nowIds.includes(id)) &&
    nowIds.every(id => beforeIds.includes(id) || placeIds.includes(id));
  if (isOnlyMerged && !hasSameIds(nowIds, beforeIds)) {
    usePlacesStore.setState({ favorites: before.places });
  }
  if (units && hasSameUnits(now.units, units)) useUnitsStore.getState().setUnits(before.units);
}

export function turnOnSync(me: string): Promise<void> {
  return inTurn(async () => {
    const before = readDevice();
    try {
      await sync(me, true);
    } catch (error) {
      undoMerge(before);
      forgetSync();
      throw error;
    }
  });
}

/** Deletes the copy in the account. The devices keep their cities. */
export function turnOffSync(me: string): Promise<void> {
  return inTurn(async () => {
    await deleteAccountCopy(me);
    forgetSync();
  });
}
