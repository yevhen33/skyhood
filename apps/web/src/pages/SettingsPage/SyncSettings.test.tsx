import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { turnOffSync, turnOnSync } from '../../lib/sync';
import { MAX_FAVORITE_PLACES, usePlacesStore } from '../../store/placesStore';
import { forgetSync, useSyncStore } from '../../store/syncStore';
import { renderWithProviders } from '../../test/utils';
import { SyncSettings } from './SyncSettings';

vi.mock('../../lib/sync', () => ({
  turnOnSync: vi.fn(() => Promise.resolve()),
  turnOffSync: vi.fn(() => Promise.resolve())
}));

beforeEach(() => forgetSync());

it('is off until it is turned on, and says when that failed', async () => {
  vi.mocked(turnOnSync).mockRejectedValueOnce(new Error('offline'));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  renderWithProviders(<SyncSettings me="me" canTurnOn />);
  const toggle = screen.getByRole('switch');
  expect(toggle).not.toBeChecked();
  await userEvent.click(toggle);
  expect(turnOnSync).toHaveBeenCalledWith('me');
  expect(await screen.findByText(/went wrong|try again/i)).toBeVisible();
  expect(toggle).not.toBeChecked();
});

it('is off for someone else, and can only be turned off while the account is restricted', async () => {
  act(() => useSyncStore.setState({ userId: 'other' }));
  renderWithProviders(<SyncSettings me="me" canTurnOn={false} />);
  expect(screen.getByRole('switch')).not.toBeChecked();
  expect(screen.getByRole('switch')).toBeDisabled();
  act(() => useSyncStore.setState({ userId: 'me' }));
  await userEvent.click(screen.getByRole('switch'));
  expect(turnOffSync).toHaveBeenCalledWith('me');
});

it('tells how many cities are only on this device', () => {
  const favorites = Array.from({ length: MAX_FAVORITE_PLACES + 2 }, (_, index) => ({
    id: index + 1,
    name: 'City',
    latitude: 1,
    longitude: 2
  }));
  usePlacesStore.setState({ favorites });
  useSyncStore.setState({ userId: 'me' });
  renderWithProviders(<SyncSettings me="me" canTurnOn />);
  expect(screen.getByText(/Only on this device: 2/)).toBeVisible();
});
