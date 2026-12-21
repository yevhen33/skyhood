import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { onlineManager, QueryClientProvider } from '@tanstack/react-query';
import { useCurrentPlace, usePlace, useSavedPlaceNames } from './queries';
import { usePlacesStore, useSavedPlaces } from '../store/placesStore';
import { useLanguageStore } from '../store/languageStore';
import { act } from '@testing-library/react';
import { createTestQueryClient, jsonResponse } from '../test/utils';

function stubGeolocation() {
  vi.stubGlobal('navigator', {
    ...navigator,
    geolocation: {
      getCurrentPosition: (success: PositionCallback) =>
        success({ coords: { latitude: 1, longitude: 2 } } as GeolocationPosition)
    }
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  onlineManager.setOnline(true);
  act(() => useLanguageStore.getState().setLanguage('en'));
});

describe('useCurrentPlace', () => {
  it('does not cache a cancelled reverse geocode as "Your location"', async () => {
    stubGeolocation();
    // The request hangs until the query's AbortSignal fires.
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError'))
            );
          })
      )
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const queryClient = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    renderHook(() => useCurrentPlace(), { wrapper });
    await waitFor(() => expect(fetch).toHaveBeenCalled());

    await queryClient.cancelQueries({ queryKey: ['current-place'] });

    expect(queryClient.getQueryData(['current-place'])).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it('still resolves offline, as an unnamed place that is refetched on reconnect', async () => {
    stubGeolocation();
    onlineManager.setOnline(false);
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue(
        jsonResponse({
          city: 'Lviv',
          locality: 'Lviv',
          principalSubdivision: 'Lviv Oblast',
          countryName: 'Ukraine'
        })
      );
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const queryClient = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useCurrentPlace(), { wrapper });

    // No name yet: the UI shows "Your location" in the current language.
    await waitFor(() => expect(result.current.data?.nameUnresolved).toBe(true));
    expect(result.current.data?.place.name).toBe('');

    onlineManager.setOnline(true);
    await waitFor(() => expect(result.current.data?.place.name).toBe('Lviv'));
    expect(result.current.data?.nameUnresolved).toBeUndefined();
  });
});

describe('language switch', () => {
  it('asks the browser again and translates the name of the current place', async () => {
    useLanguageStore.getState().setLanguage('en');
    const getCurrentPosition = vi.fn((success: PositionCallback) =>
      success({ coords: { latitude: 1, longitude: 2 } } as GeolocationPosition)
    );
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          jsonResponse({
            city: new URL(url).searchParams.get('localityLanguage') === 'ru' ? 'Львов' : 'Lviv',
            countryName: 'Ukraine'
          })
        )
      )
    );
    const queryClient = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useCurrentPlace(), { wrapper });
    await waitFor(() => expect(result.current.data?.place.name).toBe('Lviv'));

    act(() => useLanguageStore.getState().setLanguage('ru'));
    // The English place stands in while the Russian name loads: no spinner.
    expect(result.current.data?.place.name).toBe('Lviv');
    await waitFor(() => expect(result.current.data?.place.name).toBe('Львов'));
    // BigDataCloud's free API takes only the device's current position, never stored coordinates.
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it('keeps the coordinates without a name, and calls no API, if the browser fails on a switch', async () => {
    useLanguageStore.getState().setLanguage('en');
    const getCurrentPosition = vi
      .fn()
      .mockImplementationOnce((success: PositionCallback) =>
        success({ coords: { latitude: 1, longitude: 2 } } as GeolocationPosition)
      )
      .mockImplementation((_success: PositionCallback, failure: PositionErrorCallback) =>
        failure({ code: 3 } as GeolocationPositionError)
      );
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
    const fetchMock = vi.fn(() =>
      Promise.resolve(jsonResponse({ city: 'Lviv', countryName: 'Ukraine' }))
    );
    vi.stubGlobal('fetch', fetchMock);
    const queryClient = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useCurrentPlace(), { wrapper });
    await waitFor(() => expect(result.current.data?.place.name).toBe('Lviv'));

    act(() => useLanguageStore.getState().setLanguage('ru'));
    await waitFor(() => expect(result.current.data?.nameUnresolved).toBe(true));
    expect(result.current.data?.place).toEqual({ name: '', latitude: 1, longitude: 2 });
    expect(result.current.data?.fallbackReason).toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('keeps showing a cached city offline instead of the offline error', async () => {
    useLanguageStore.getState().setLanguage('en');
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          jsonResponse({
            id: 702550,
            name: 'Lviv',
            latitude: 49.8,
            longitude: 24.0,
            country: 'Ukraine',
            timezone: 'Europe/Kyiv'
          })
        )
      )
    );
    const queryClient = createTestQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => usePlace(702550), { wrapper });
    await waitFor(() => expect(result.current.data?.name).toBe('Lviv'));

    onlineManager.setOnline(false);
    act(() => useLanguageStore.getState().setLanguage('ru'));

    expect(result.current.isPending).toBe(false);
    expect(result.current.data?.name).toBe('Lviv');
  });
});

describe('useSavedPlaceNames', () => {
  it('names saved cities in the current language, once each, and keeps what failed', async () => {
    const save = (id: number, name: string) =>
      usePlacesStore.getState().toggleFavorite({ id, name, latitude: id, longitude: id });
    save(1, 'Kyiv');
    save(2, 'Lviv');
    const fetchMock = vi.fn(async (input: string) => {
      const params = new URL(input).searchParams;
      if (params.get('id') === '2') return jsonResponse({ error: true }, 400);
      const name = params.get('language') === 'ru' ? 'Киев' : 'Kyiv';
      return jsonResponse({ id: 1, name, latitude: 1, longitude: 1 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const queryClient = createTestQueryClient();
    const { result } = renderHook(
      () => {
        useSavedPlaceNames();
        return useSavedPlaces('favorites').map(place => place.name);
      },
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        )
      }
    );
    await waitFor(() =>
      expect(usePlacesStore.getState().favorites[0]?.names?.en?.name).toBe('Kyiv')
    );

    act(() => useLanguageStore.getState().setLanguage('ru'));
    await waitFor(() => expect(result.current).toEqual(['Киев', 'Lviv']));

    act(() => useLanguageStore.getState().setLanguage('en'));
    expect(result.current).toEqual(['Kyiv', 'Lviv']);
    const kyivCalls = fetchMock.mock.calls.filter(([url]) => url.includes('id=1'));
    expect(kyivCalls).toHaveLength(2);
  });
});
