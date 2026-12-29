import { act, render } from '@testing-library/react';
import { HttpError } from '../../api/http';
import { watchSignedInUser } from '../../api/presence';
import { hasStoredSession } from '../../lib/accounts';
import { syncNow } from '../../lib/sync';
import { PLACES_STORAGE_KEY, usePlacesStore } from '../../store/placesStore';
import { forgetSync, useSyncStatus, useSyncStore } from '../../store/syncStore';
import SyncTracker from './SyncTracker';

vi.mock('../../api/presence', () => ({ watchSignedInUser: vi.fn(() => () => {}) }));
vi.mock('../../lib/accounts', { spy: true });
vi.mock('../../lib/sync', () => ({ syncNow: vi.fn(() => Promise.resolve()) }));

const kyiv = { id: 1, name: 'Kyiv', latitude: 50, longitude: 30 };

function signIn(me: string | null): void {
  act(() => vi.mocked(watchSignedInUser).mock.lastCall?.[0](me));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(syncNow).mockClear();
  useSyncStore.setState({ userId: 'me', copyId: 'copy', placeIds: [], units: null });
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

it('forgets the account after signing out, but not when the session only could not be renewed', () => {
  render(<SyncTracker />);
  vi.mocked(hasStoredSession).mockReturnValue(true);
  signIn(null);
  expect(useSyncStore.getState().userId).toBe('me');
  signIn('me');
  vi.mocked(hasStoredSession).mockReturnValue(false);
  signIn(null);
  expect(useSyncStore.getState().userId).toBeNull();
});

it('takes over what another tab has changed, also while the sync is off here', () => {
  act(() => forgetSync());
  render(<SyncTracker />);
  localStorage.setItem(
    PLACES_STORAGE_KEY,
    JSON.stringify({ state: { favorites: [kyiv], recents: [] }, version: 0 })
  );
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: PLACES_STORAGE_KEY })));
  expect(usePlacesStore.getState().favorites).toEqual([expect.objectContaining({ id: 1 })]);
});

it('waits until a removed city can not be put back any more', () => {
  usePlacesStore.setState({ favorites: [kyiv] });
  render(<SyncTracker />);
  signIn('me');
  vi.mocked(syncNow).mockClear();
  act(() => usePlacesStore.getState().removeFavorite(1));
  act(() => vi.advanceTimersByTime(5000));
  expect(syncNow).not.toHaveBeenCalled();
  act(() => usePlacesStore.getState().dismissNotice());
  act(() => vi.advanceTimersByTime(3000));
  expect(syncNow).toHaveBeenCalledTimes(1);
});

it('stops asking when it is refused, and says so', async () => {
  vi.mocked(syncNow).mockRejectedValueOnce(new HttpError(403, 'account_not_active'));
  render(<SyncTracker />);
  signIn('me');
  await act(async () => {});
  expect(useSyncStatus.getState().isRefused).toBe(true);
  act(() => vi.advanceTimersByTime(120_000));
  expect(syncNow).toHaveBeenCalledTimes(1);
});

it('tries again after a failure that passes', async () => {
  vi.mocked(syncNow).mockRejectedValueOnce(new HttpError(409, 'changed_elsewhere'));
  render(<SyncTracker />);
  signIn('me');
  await act(async () => {});
  expect(useSyncStatus.getState().isRefused).toBe(false);
  act(() => vi.advanceTimersByTime(61_000));
  expect(syncNow).toHaveBeenCalledTimes(2);
});

it('leaves a change of another tab to that tab', () => {
  render(<SyncTracker />);
  signIn('me');
  vi.mocked(syncNow).mockClear();
  localStorage.setItem(
    PLACES_STORAGE_KEY,
    JSON.stringify({ state: { favorites: [{ ...kyiv, id: 9 }], recents: [] }, version: 0 })
  );
  act(() => void window.dispatchEvent(new StorageEvent('storage', { key: PLACES_STORAGE_KEY })));
  act(() => vi.advanceTimersByTime(5000));
  expect(usePlacesStore.getState().favorites).toHaveLength(1);
  expect(syncNow).not.toHaveBeenCalled();
});
