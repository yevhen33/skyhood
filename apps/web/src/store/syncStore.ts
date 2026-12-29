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
}

const OFF: SyncState = { userId: null, copyId: null, placeIds: [], units: null };

export const useSyncStore = create<SyncState>()(persist(() => OFF, { name: SYNC_STORAGE_KEY }));

export function forgetSync(): void {
  if (useSyncStore.getState().userId !== null) useSyncStore.setState(OFF);
}
