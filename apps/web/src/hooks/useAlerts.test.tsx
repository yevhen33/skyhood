import { renderHook, waitFor } from '@testing-library/react';
import * as api from '../api/alerts';
import * as push from '../lib/push';
import { useKeepPushAddress } from './useAlerts';

beforeEach(() => {
  vi.spyOn(push, 'hasPushMoved').mockResolvedValue(false);
  vi.spyOn(push, 'unsubscribeFromPush').mockResolvedValue();
  vi.spyOn(api, 'addPushDevice').mockResolvedValue();
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it('stops the warnings of the person who used this browser before', async () => {
  push.rememberPush('ann', 'https://push.example/1');
  const { rerender } = renderHook(({ me }) => useKeepPushAddress(me), {
    initialProps: { me: null as string | null }
  });
  expect(push.unsubscribeFromPush).not.toHaveBeenCalled();
  rerender({ me: 'bob' });
  await waitFor(() => expect(push.unsubscribeFromPush).toHaveBeenCalledTimes(1));
  // Not told to the database as the new person's.
  expect(push.hasPushMoved).not.toHaveBeenCalled();
  expect(api.addPushDevice).not.toHaveBeenCalled();
});

it('leaves their own warnings alone', async () => {
  push.rememberPush('ann', 'https://push.example/1');
  renderHook(() => useKeepPushAddress('ann'));
  await waitFor(() => expect(push.hasPushMoved).toHaveBeenCalled());
  expect(push.unsubscribeFromPush).not.toHaveBeenCalled();
});
