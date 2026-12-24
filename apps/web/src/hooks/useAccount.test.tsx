import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import * as api from '../api/account';
import { useSignOut } from './useAccount';
import { ALERTS_QUERY_KEY } from './usePeople';

it('looks at the weather warnings of this browser again after a failed sign-out', async () => {
  vi.spyOn(api, 'signOut').mockRejectedValue(new Error('offline'));
  const queryClient = new QueryClient();
  const loadAlerts = vi.fn().mockResolvedValue('alerts');
  const { result } = renderHook(
    () => {
      useQuery({ queryKey: [...ALERTS_QUERY_KEY, 'ann'], queryFn: loadAlerts });
      return useSignOut();
    },
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      )
    }
  );
  await waitFor(() => expect(loadAlerts).toHaveBeenCalledTimes(1));
  act(() => result.current.mutate());
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(loadAlerts).toHaveBeenCalledTimes(2);
  vi.restoreAllMocks();
});
