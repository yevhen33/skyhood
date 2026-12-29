import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SyncBase } from '../lib/mergeSynced';

export const SYNC_STORAGE_KEY = 'skyhood:sync';

/**
 * Whether this device syncs cities and units, and with whose account (#73). Per device: whoever signs
 * in here next must not get the cities of the last person into their account.
 */
interface SyncState extends SyncBase {
  userId: string | null;
  /** On its way to the account. If the answer gets lost, a copy like this one is our own change. */
  pending: Pick<SyncBase, 'placeIds' | 'units'> | null;
}

const OFF: SyncState = {
  userId: null,
  copyId: null,
  placeIds: [],
  units: null,
  pending: null
};

export const useSyncStore = create<SyncState>()(
  persist(() => OFF, {
    name: SYNC_STORAGE_KEY
  })
);

/**
 * Whether the server refuses the changes of this device. Apart from the stored state: with a full
 * storage, setting it there would fail as well.
 */
export const useSyncStatus = create<{ isRefused: boolean }>()(() => ({ isRefused: false }));

export function forgetSync(): void {
  if (useSyncStore.getState().userId !== null) useSyncStore.setState(OFF);
}
