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
 * The stored list is the true one. It is newer when another tab has just changed it, and older when
 * the storage was full: a city that is missing there would look removed here after a reload.
 */
function readStoredPlaces(): void {
  const entry = localStorage.getItem(PLACES_STORAGE_KEY);
  if (entry === null) return;
  const { state } = JSON.parse(entry) as { state?: unknown };
  const storedIds = sanitizePlaces(state).favorites.map(({ id }) => id);
  if (!hasSameIds(storedIds, placeIdsOf(readDevice()))) void usePlacesStore.persist.rehydrate();
}

/** What a merge is about to change here, and what it found. */
type OnMerge = (device: SyncedSettings, merged: SyncedSettings) => void;

/** `isFirst`: the person has just turned it on here, so there may be no copy in the account yet. */
async function sync(me: string, isFirst: boolean, onMerge?: OnMerge): Promise<void> {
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

    // Removed while the copy was loading. The place stays free until it can't be put back any more:
    // then the tracker syncs again.
    if (!isFirst && usePlacesStore.getState().lastRemoved) return;

    readStoredPlaces();
    const base = findBase(copy);
    const device = readDevice();
    const merged = mergeSynced(base, device, copy);
    onMerge?.(device, merged);
    // At once, before anything else can change them. The base comes last, and it is the copy as it is
    // now: whatever fails here or in saving, the next sync finds the same changes again.
    if (!hasSameIds(placeIdsOf(merged), placeIdsOf(device))) {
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

export function turnOnSync(me: string): Promise<void> {
  return inTurn(async () => {
    const before = readDevice();
    // What the merges have left here. Anything else is a change of the person, which stays.
    let expected = before;
    let hasOwnPlaces = false;
    let hasOwnUnits = false;
    const compare = (device: SyncedSettings): void => {
      hasOwnPlaces ||= !hasSameIds(placeIdsOf(device), placeIdsOf(expected));
      hasOwnUnits ||= !hasSameUnits(device.units, expected.units);
    };
    try {
      await sync(me, true, (device, merged) => {
        compare(device);
        expected = merged;
      });
    } catch (error) {
      compare(readDevice());
      // First, as it makes room in a full storage.
      forgetSync();
      if (!hasOwnPlaces) usePlacesStore.setState({ favorites: before.places });
      if (!hasOwnUnits) useUnitsStore.getState().setUnits(before.units);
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
