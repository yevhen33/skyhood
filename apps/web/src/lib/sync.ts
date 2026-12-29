import { deleteAccountCopy, loadAccountCopy, saveAccountCopy, SyncConflict } from '../api/sync';
import { usePlacesStore } from '../store/placesStore';
import { forgetSync, useSyncStore } from '../store/syncStore';
import { useUnitsStore } from '../store/unitsStore';
import { hasSameIds, hasSameUnits, mergeSynced, type SyncedSettings } from './mergeSynced';

const MAX_ATTEMPTS = 4;

const placeIdsOf = ({ places }: SyncedSettings): number[] => places.map(({ id }) => id);

function readDevice(): SyncedSettings {
  const { temperature, windSpeed, precipitation, pressure } = useUnitsStore.getState();
  return {
    places: usePlacesStore.getState().favorites,
    units: { temperature, windSpeed, precipitation, pressure }
  };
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

    const base = isFirst && attempt === 0 ? { placeIds: [], units: null } : useSyncStore.getState();
    const device = readDevice();
    const merged = mergeSynced(base, device, copy);
    // At once, before anything else can change them. The rest is still to be saved, so the base is
    // the copy as it is now: if saving fails, the next sync finds the same changes again.
    useSyncStore.setState({
      userId: me,
      placeIds: copy ? placeIdsOf(copy) : [],
      units: copy?.units ?? null
    });
    if (!hasSameIds(placeIdsOf(merged), placeIdsOf(device))) {
      usePlacesStore.setState({ favorites: merged.places });
    }
    if (!hasSameUnits(merged.units, device.units)) useUnitsStore.getState().setUnits(merged.units);
    if (!merged.upload) return;

    try {
      await saveAccountCopy(merged.upload, copy?.revision ?? null);
    } catch (error) {
      if (error instanceof SyncConflict) continue;
      throw error;
    }
    if (useSyncStore.getState().userId === me) {
      useSyncStore.setState({ placeIds: placeIdsOf(merged.upload), units: merged.upload.units });
    }
    return;
  }
  throw new SyncConflict('Other devices kept changing the synced settings');
}

/** One at a time: two would both start from the same copy. */
let last: Promise<unknown> = Promise.resolve();

function inTurn(run: () => Promise<void>): Promise<void> {
  const next = last.then(run);
  last = next.catch(() => {});
  return next;
}

export function syncNow(me: string): Promise<void> {
  return inTurn(async () => {
    if (useSyncStore.getState().userId === me) await sync(me, false);
  });
}

export function turnOnSync(me: string): Promise<void> {
  return inTurn(async () => {
    try {
      await sync(me, true);
    } catch (error) {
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
