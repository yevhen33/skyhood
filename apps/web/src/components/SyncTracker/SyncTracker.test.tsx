import { act, render } from '@testing-library/react';
import { watchSignedInUser } from '../../api/presence';
import { syncNow } from '../../lib/sync';
import { PLACES_STORAGE_KEY, usePlacesStore } from '../../store/placesStore';
import { useSyncStore } from '../../store/syncStore';
import SyncTracker from './SyncTracker';

vi.mock('../../api/presence', () => ({ watchSignedInUser: vi.fn(() => () => {}) }));
vi.mock('../../lib/sync', () => ({ syncNow: vi.fn(() => Promise.resolve()) }));

const kyiv = { id: 1, name: 'Kyiv', latitude: 50, longitude: 30 };

function signIn(me: string): void {
  act(() => vi.mocked(watchSignedInUser).mock.lastCall?.[0](me));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(syncNow).mockClear();
  useSyncStore.setState({ userId: 'me', placeIds: [], units: null });
});

it('syncs at the start, after a change, and on coming back', () => {
  render(<SyncTracker />);
  expect(syncNow).not.toHaveBeenCalled();
  signIn('me');
  expect(syncNow).toHaveBeenCalledTimes(1);
  act(() => usePlacesStore.getState().toggleFavorite(kyiv));
  act(() => vi.advanceTimersByTime(3000));
  expect(syncNow).toHaveBeenCalledTimes(2);
  // Recently viewed cities stay here.
  act(() => usePlacesStore.getState().addRecent(kyiv));
  act(() => vi.advanceTimersByTime(3000));
  expect(syncNow).toHaveBeenCalledTimes(2);
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
  expect(syncNow).toHaveBeenCalledTimes(3);
});

it('never syncs with the account of someone else who signs in here', () => {
  render(<SyncTracker />);
  signIn('other');
  expect(syncNow).not.toHaveBeenCalled();
  expect(useSyncStore.getState().userId).toBeNull();
});

it('takes over what another tab has changed', () => {
  render(<SyncTracker />);
  signIn('me');
  localStorage.setItem(
    PLACES_STORAGE_KEY,
    JSON.stringify({ state: { favorites: [kyiv], recents: [] }, version: 0 })
  );
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: PLACES_STORAGE_KEY })));
  expect(usePlacesStore.getState().favorites).toEqual([expect.objectContaining({ id: 1 })]);
});
