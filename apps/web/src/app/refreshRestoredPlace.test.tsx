import { onlineManager, QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  CURRENT_PLACE_QUERY_KEY,
  defaultPlace,
  useCurrentPlace,
  type CurrentPlace
} from '../hooks/queries';
import { createTestQueryClient, jsonResponse, mockFetch } from '../test/utils';
import { refreshRestoredPlace } from './refreshRestoredPlace';

const LVIV = { coords: { latitude: 49.84, longitude: 24.03 } } as GeolocationPosition;
const REFUSED: CurrentPlace = { place: defaultPlace('en'), fallbackReason: 'denied' };

function setUp(restored: CurrentPlace, permission: PermissionState | 'unknown') {
  const getCurrentPosition = vi.fn((success: PositionCallback) => success(LVIV));
  const query =
    permission === 'unknown'
      ? vi.fn().mockRejectedValue(new TypeError('Unknown permission'))
      : vi.fn().mockResolvedValue(Object.assign(new EventTarget(), { state: permission }));
  vi.stubGlobal('navigator', {
    ...navigator,
    geolocation: { getCurrentPosition },
    permissions: { query }
  });
  mockFetch({ 'reverse-geocode-client': () => jsonResponse({ city: 'Lviv' }) });
  const queryClient: QueryClient = createTestQueryClient();
  queryClient.setQueryData([...CURRENT_PLACE_QUERY_KEY, 'en'], restored);
  const { result } = renderHook(() => useCurrentPlace(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
  });
  return { queryClient, result, getCurrentPosition };
}

describe('refreshRestoredPlace', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    onlineManager.setOnline(true);
  });

  it('finds the location when access was allowed after a refusal', async () => {
    const { queryClient, result } = setUp(REFUSED, 'granted');
    await act(() => refreshRestoredPlace(queryClient));
    await waitFor(() => expect(result.current.data?.place.name).toBe('Lviv'));
    expect(result.current.data?.fallbackReason).toBeUndefined();
  });

  it.each(['denied', 'prompt', 'unknown'] as const)(
    'keeps the default city and asks nothing while the permission is %s',
    async permission => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { queryClient, result, getCurrentPosition } = setUp(REFUSED, permission);
      await act(() => refreshRestoredPlace(queryClient));
      expect(result.current.data).toEqual(REFUSED);
      expect(getCurrentPosition).not.toHaveBeenCalled();
    }
  );

  it('detects a known location again, but only online', async () => {
    const kyiv: CurrentPlace = { place: { name: 'Kyiv', latitude: 50.45, longitude: 30.52 } };
    const { queryClient, result, getCurrentPosition } = setUp(kyiv, 'granted');

    onlineManager.setOnline(false);
    await act(() => refreshRestoredPlace(queryClient));
    expect(getCurrentPosition).not.toHaveBeenCalled();

    onlineManager.setOnline(true);
    await act(() => refreshRestoredPlace(queryClient));
    await waitFor(() => expect(result.current.data?.place.name).toBe('Lviv'));
  });
});
