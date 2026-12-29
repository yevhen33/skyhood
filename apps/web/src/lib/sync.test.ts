import * as api from '../api/sync';
import { METRIC_UNITS } from '../api/openMeteo';
import { PLACES_STORAGE_KEY, usePlacesStore, type SavedPlace } from '../store/placesStore';
import { forgetSync, useSyncStore } from '../store/syncStore';
import { useUnitsStore } from '../store/unitsStore';
import type { SyncedSettings } from './mergeSynced';
import { syncNow, turnOffSync, turnOnSync } from './sync';

vi.mock('../api/sync', { spy: true });

const place = (id: number): SavedPlace => ({ id, name: `City ${id}`, latitude: 1, longitude: 2 });
const here = () => usePlacesStore.getState().favorites.map(({ id }) => id);
const setHere = (...ids: number[]) => usePlacesStore.setState({ favorites: ids.map(place) });

/** The copy in the account, with the rule of the database: only the last revision can be changed. */
let copy: api.AccountCopy | null;
let revisions: number;
let copies: number;
const store = (ids: number[], units = METRIC_UNITS) => {
  revisions += 1;
  if (!copy) copies += 1;
  copy = { id: `copy ${copies}`, places: ids.map(place), units, revision: String(revisions) };
  return copy.id;
};
const inAccount = () => copy?.places.map(({ id }) => id);

beforeEach(() => {
  copy = null;
  revisions = 0;
  copies = 0;
  forgetSync();
  vi.mocked(api.loadAccountCopy).mockImplementation(async () => copy);
  vi.mocked(api.saveAccountCopy).mockImplementation(async (settings: SyncedSettings, known) => {
    if ((copy?.revision ?? null) !== known) throw new api.SyncConflict();
    return store(
      settings.places.map(({ id }) => id),
      settings.units
    );
  });
  vi.mocked(api.deleteAccountCopy).mockImplementation(async () => {
    copy = null;
  });
});

it('creates the copy, and then sends only what has changed', async () => {
  setHere(1, 2);
  await turnOnSync('me');
  expect(inAccount()).toEqual([1, 2]);
  await syncNow('me');
  expect(api.saveAccountCopy).toHaveBeenCalledTimes(1);
  setHere(2);
  await syncNow('me');
  expect(inAccount()).toEqual([2]);
});

it('joins the lists of a second device and takes the units of the account', async () => {
  store([1, 2], { ...METRIC_UNITS, temperature: 'fahrenheit' });
  setHere(2, 3);
  await turnOnSync('me');
  expect(here()).toEqual([1, 2, 3]);
  expect(inAccount()).toEqual([1, 2, 3]);
  expect(useUnitsStore.getState().temperature).toBe('fahrenheit');
});

it('reads again when another device was faster', async () => {
  setHere(1);
  await turnOnSync('me');
  setHere(1, 2);
  vi.mocked(api.saveAccountCopy).mockImplementationOnce(async () => {
    store([1, 3]);
    throw new api.SyncConflict();
  });
  await syncNow('me');
  expect(new Set(inAccount())).toEqual(new Set([1, 2, 3]));
  expect(here()).toEqual(inAccount());
});

it('finds the same changes again after a failure', async () => {
  setHere(1, 2);
  await turnOnSync('me');
  setHere(1, 3);
  vi.mocked(api.saveAccountCopy).mockRejectedValueOnce(new api.SyncError(0, 'offline'));
  await expect(syncNow('me')).rejects.toThrow('offline');
  expect(here()).toEqual([1, 3]);
  await syncNow('me');
  expect(inAccount()).toEqual([1, 3]);
});

it('keeps a change made while it was saving', async () => {
  setHere(1);
  await turnOnSync('me');
  setHere(1, 2);
  vi.mocked(api.saveAccountCopy).mockImplementationOnce(async settings => {
    setHere(1, 2, 3);
    return store(settings.places.map(({ id }) => id));
  });
  await syncNow('me');
  await syncNow('me');
  expect(here()).toEqual([1, 2, 3]);
  expect(inAccount()).toEqual([1, 2, 3]);
});

it('stops when the copy was deleted on another device, and keeps the cities', async () => {
  setHere(1);
  await turnOnSync('me');
  copy = null;
  await syncNow('me');
  expect(useSyncStore.getState().userId).toBeNull();
  expect(here()).toEqual([1]);
  expect(copy).toBeNull();
});

it('is off again when it could not be turned on', async () => {
  vi.mocked(api.saveAccountCopy).mockRejectedValueOnce(new api.SyncError(403, 'no'));
  await expect(turnOnSync('me')).rejects.toThrow('no');
  expect(useSyncStore.getState().userId).toBeNull();
});

it('deletes the copy when it is turned off', async () => {
  setHere(1);
  await turnOnSync('me');
  await turnOffSync('me');
  expect(copy).toBeNull();
  expect(here()).toEqual([1]);
  setHere(1, 2);
  await syncNow('me');
  expect(copy).toBeNull();
});

it('takes a copy that was deleted and made again for a new one', async () => {
  setHere(1, 2);
  await turnOnSync('me');
  copy = null;
  store([7]);
  await syncNow('me');
  expect(here()).toEqual([7, 1, 2]);
  expect(inAccount()).toEqual([7, 1, 2]);
});

it('loses nothing when the copy is deleted while it is being turned on', async () => {
  store([1, 2]);
  setHere(1, 2, 3);
  vi.mocked(api.saveAccountCopy).mockImplementationOnce(async () => {
    copy = null;
    throw new api.SyncConflict();
  });
  await turnOnSync('me');
  expect(here()).toEqual([1, 2, 3]);
  expect(inAccount()).toEqual([1, 2, 3]);
});

it('knows its own change again when only the answer was lost', async () => {
  setHere(1);
  await turnOnSync('me');
  setHere(1, 2);
  vi.mocked(api.saveAccountCopy).mockImplementationOnce(async settings => {
    store(settings.places.map(({ id }) => id));
    throw new api.SyncError(0, 'timeout');
  });
  await expect(syncNow('me')).rejects.toThrow('timeout');
  setHere(1);
  await syncNow('me');
  expect(here()).toEqual([1]);
  expect(inAccount()).toEqual([1]);
});

it('takes the cities of the account back when it could not be turned on', async () => {
  store([1, 2], { ...METRIC_UNITS, temperature: 'fahrenheit' });
  setHere(2, 3);
  vi.mocked(api.saveAccountCopy).mockRejectedValueOnce(new api.SyncError(0, 'offline'));
  await expect(turnOnSync('me')).rejects.toThrow('offline');
  expect(here()).toEqual([2, 3]);
  expect(useUnitsStore.getState().temperature).toBe('celsius');
});

it('does not count a city that the full storage has refused as synced', async () => {
  setHere(1);
  await turnOnSync('me');
  store([1, 2]);
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key: string
  ) {
    if (key === PLACES_STORAGE_KEY) throw new DOMException('full', 'QuotaExceededError');
  });
  await expect(syncNow('me')).rejects.toThrow('full');
  await expect(syncNow('me')).rejects.toThrow('full');
  expect(useSyncStore.getState().placeIds).toEqual([1]);
  setItem.mockRestore();
});

it('takes a city that another tab has just added, instead of writing the old list over it', async () => {
  setHere(1);
  await turnOnSync('me');
  localStorage.setItem(
    PLACES_STORAGE_KEY,
    JSON.stringify({ state: { favorites: [place(1), place(2)], recents: [] }, version: 0 })
  );
  await syncNow('me');
  expect(here()).toEqual([1, 2]);
  expect(inAccount()).toEqual([1, 2]);
});

it('does not send a removal that can still be undone', async () => {
  setHere(1, 2);
  await turnOnSync('me');
  vi.mocked(api.loadAccountCopy).mockImplementationOnce(async () => {
    usePlacesStore.getState().removeFavorite(2);
    return copy;
  });
  await syncNow('me');
  expect(inAccount()).toEqual([1, 2]);
  usePlacesStore.getState().dismissNotice();
  await syncNow('me');
  expect(inAccount()).toEqual([1]);
});

it('takes the cities back also when the storage is full', async () => {
  store([1, 2]);
  setHere(3);
  const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  await expect(turnOnSync('me')).rejects.toThrow('full');
  setItem.mockRestore();
  expect(here()).toEqual([3]);
});

it('keeps an order that was changed while turning it on failed', async () => {
  setHere(1, 2);
  vi.mocked(api.saveAccountCopy).mockImplementationOnce(async () => {
    setHere(2, 1);
    throw new api.SyncError(0, 'timeout');
  });
  await expect(turnOnSync('me')).rejects.toThrow('timeout');
  expect(here()).toEqual([2, 1]);
});
