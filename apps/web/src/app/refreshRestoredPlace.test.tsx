import { onlineManager, QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { CURRENT_PLACE_QUERY_KEY, useCurrentPlace, type CurrentPlace } from '../hooks/queries';
import { createTestQueryClient, jsonResponse, mockFetch, stubTimeZone } from '../test/utils';
import { usePlacesStore } from '../store/placesStore';
import { refreshRestoredPlace } from './refreshRestoredPlace';

const LVIV = { coords: { latitude: 49.84, longitude: 24.03 } } as GeolocationPosition;
// What the time zone of these tests gives.
const KYIV = {
  id: 703448,
  name: 'Kyiv',
  country: 'Ukraine',
  timezone: 'Europe/Kyiv',
  latitude: 50.45466,
  longitude: 30.5238
};
const REFUSED: CurrentPlace = { place: KYIV, fallbackReason: 'denied', fallbackSource: 'timeZone' };

function setUp(restored: CurrentPlace, permission: PermissionState | 'unknown') {
  const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>(success => success(LVIV));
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
  beforeEach(() => stubTimeZone('Europe/Kyiv'));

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

  it('shows a favorite city added since the refusal', async () => {
    const { queryClient, result, getCurrentPosition } = setUp(REFUSED, 'denied');
    usePlacesStore.getState().toggleFavorite({ ...KYIV, id: 1, name: 'Odesa' });
    await act(() => refreshRestoredPlace(queryClient));
    await waitFor(() => expect(result.current.data?.place.name).toBe('Odesa'));
    expect(result.current.data?.fallbackReason).toBe('denied');
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it('keeps the default city on screen when the system refuses what the site is allowed', async () => {
    const { queryClient, result, getCurrentPosition } = setUp(REFUSED, 'granted');
    getCurrentPosition.mockImplementation((_success, failure) =>
      failure?.({ code: 1 } as GeolocationPositionError)
    );
    const reset = vi.spyOn(queryClient, 'resetQueries');
    await act(() => refreshRestoredPlace(queryClient));
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(reset).not.toHaveBeenCalled();
    expect(result.current.data).toEqual(REFUSED);
  });

  it('keeps the default city offline, where only its forecast is saved', async () => {
    const { queryClient, result, getCurrentPosition } = setUp(REFUSED, 'granted');
    onlineManager.setOnline(false);
    await act(() => refreshRestoredPlace(queryClient));
    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(result.current.data).toEqual(REFUSED);
  });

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
