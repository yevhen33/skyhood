import { useCallback } from 'react';
import {
  keepPreviousData,
  queryOptions,
  useQuery,
  useQueryClient,
  type Query,
  type QueryClient
} from '@tanstack/react-query';
import {
  getAirQuality,
  getCurrentTemperatures,
  getForecast,
  getPlaceById,
  MIN_SEARCH_LENGTH,
  reverseGeocode,
  searchPlaces
} from '../api/openMeteo';
import type { Place } from '../api/types';
import {
  getCurrentCoordinates,
  GeolocationUnavailableError,
  type GeolocationFailure
} from '../lib/geolocation';
import { useUnits } from '../store/unitsStore';
import { usePlacesStore, type SavedPlace } from '../store/placesStore';
import { useLanguage } from '../i18n';
import type { Language } from '../i18n/languages';

const FIVE_MINUTES = 5 * 60 * 1000;
/** Open-Meteo updates current conditions every 15 minutes. */
export const FORECAST_REFRESH_MS = 15 * 60 * 1000;

export const DEFAULT_PLACE: Place = {
  id: 703448,
  name: 'Kyiv',
  region: 'Kyiv City',
  country: 'Ukraine',
  timezone: 'Europe/Kyiv',
  latitude: 50.45466,
  longitude: 30.5238
};

// Names as Open-Meteo's geocoding returns them for this id, so the fallback matches the city page.
const DEFAULT_PLACE_NAMES: Record<Language, Pick<Place, 'name' | 'region' | 'country'>> = {
  en: { name: DEFAULT_PLACE.name, region: DEFAULT_PLACE.region, country: DEFAULT_PLACE.country },
  uk: { name: 'Київ', region: 'Місто Київ', country: 'Україна' },
  ru: { name: 'Киев', region: 'Киев', country: 'Украина' }
};

export function defaultPlace(language: Language): Place {
  return { ...DEFAULT_PLACE, ...DEFAULT_PLACE_NAMES[language] };
}

export interface CurrentPlace {
  place: Place;
  /** Why we fell back to the default place; undefined when the user's location was used. */
  fallbackReason?: GeolocationFailure;
  /** Reverse geocoding failed (e.g. offline): the place is only coordinates for now. */
  nameUnresolved?: boolean;
}

/** Prefix of every current-place query (one per language): use it to invalidate or reset. */
export const CURRENT_PLACE_QUERY_KEY = ['current-place'] as const;

/** Any language's cached current place: its coordinates and fallback hold for every language. */
function cachedCurrentPlace(queryClient: QueryClient): CurrentPlace | undefined {
  return queryClient
    .getQueriesData<CurrentPlace>({ queryKey: CURRENT_PLACE_QUERY_KEY })
    .find(([, data]) => data !== undefined)?.[1];
}

/** `enabled: false` returns only what is already known and never asks the browser. */
export function useCurrentPlace({ enabled = true }: { enabled?: boolean } = {}) {
  const language = useLanguage();
  const queryClient = useQueryClient();
  return useQuery({
    // Per language, because the place name comes back in it.
    queryKey: [...CURRENT_PLACE_QUERY_KEY, language],
    enabled,
    // A resolved place is kept for the session; an unnamed one is retried on reconnect.
    staleTime: (query: Query<CurrentPlace>) => (query.state.data?.nameUnresolved ? 0 : Infinity),
    retry: false,
    // Geolocation works offline and the lookup below has its own fallback, so never pause:
    // a paused query would leave Home on "Detecting your location…" with no network.
    networkMode: 'always',
    // React Query turns this off by default for networkMode 'always'.
    refetchOnReconnect: true,
    // After a language switch keep showing the forecast while the name is translated.
    placeholderData: () => cachedCurrentPlace(queryClient),
    queryFn: async ({ signal }): Promise<CurrentPlace> => {
      // A known fallback holds for every language: don't ask the browser again after a refusal.
      // useRedetectLocation resets every entry, so a deliberate retry still asks.
      const cached = cachedCurrentPlace(queryClient);
      if (cached?.fallbackReason) {
        return { place: defaultPlace(language), fallbackReason: cached.fallbackReason };
      }

      // BigDataCloud's free API takes only the device's current position, never stored
      // coordinates, so a language switch asks the browser again. Permission is already granted
      // then, and `maximumAge` lets the browser answer at once with its recent position.
      let coords;
      try {
        coords = await getCurrentCoordinates();
      } catch (error) {
        // The location worked earlier this session: keep its forecast, just without a name.
        if (cached) {
          return {
            place: {
              name: '',
              latitude: cached.place.latitude,
              longitude: cached.place.longitude
            },
            nameUnresolved: true
          };
        }
        const reason = error instanceof GeolocationUnavailableError ? error.reason : 'unavailable';
        return { place: defaultPlace(language), fallbackReason: reason };
      }

      try {
        return {
          place: await reverseGeocode(coords.latitude, coords.longitude, language, signal)
        };
      } catch (error) {
        // A cancelled query must not be cached as a successful "Your location" result.
        if (signal.aborted) throw error;
        // The forecast only needs coordinates, so a failed name lookup is not fatal.
        console.warn('Reverse geocoding failed', error);
        // No name: the UI shows "Your location" in the current language.
        return { place: { name: '', ...coords }, nameUnresolved: true };
      }
    }
  });
}

/**
 * Asks the browser for the location again. The current place is cached for the whole session
 * (a fallback to the default city included), so a retry has to reset that cache.
 */
export function useRedetectLocation(): () => Promise<void> {
  const queryClient = useQueryClient();
  return useCallback(
    () => queryClient.resetQueries({ queryKey: CURRENT_PLACE_QUERY_KEY }),
    [queryClient]
  );
}

export function useForecast(place: Place | undefined, days: number) {
  const units = useUnits();
  return useQuery({
    queryKey: [
      'forecast',
      place?.latitude,
      place?.longitude,
      days,
      units.temperature,
      units.windSpeed,
      units.precipitation
    ],
    enabled: place !== undefined,
    staleTime: FIVE_MINUTES,
    // Weather goes stale on a tab left open: refresh on return (if older than staleTime)
    // and periodically while the tab is visible.
    refetchOnWindowFocus: true,
    refetchInterval: FORECAST_REFRESH_MS,
    queryFn: ({ signal }) => {
      if (!place) throw new Error('Place is required');
      return getForecast(place.latitude, place.longitude, days, units, signal);
    }
  });
}

export function useAirQuality(place: Place) {
  return useQuery({
    queryKey: ['air-quality', place.latitude, place.longitude],
    staleTime: FIVE_MINUTES,
    refetchOnWindowFocus: true,
    // Air-quality models update hourly.
    refetchInterval: FORECAST_REFRESH_MS * 4,
    queryFn: ({ signal }) => getAirQuality(place.latitude, place.longitude, signal)
  });
}

function placeQuery(id: number | undefined, language: Language) {
  return queryOptions<Place>({
    queryKey: ['place', id, language],
    staleTime: Infinity,
    queryFn: ({ signal }) => {
      if (id === undefined) throw new Error('Place id is required');
      return getPlaceById(id, language, signal);
    }
  });
}

export function usePlace(id: number | undefined) {
  const language = useLanguage();
  const queryClient = useQueryClient();
  return useQuery({
    ...placeQuery(id, language),
    enabled: id !== undefined,
    // The same place in another language stands in until (or, offline, instead of) the
    // translated name, so a language switch never hides a forecast that is already cached.
    placeholderData: () =>
      queryClient
        .getQueriesData<Place>({ queryKey: ['place', id] })
        .find(([, data]) => data !== undefined)?.[1]
  });
}

/**
 * Looks up the names of saved cities in the current language and stores them, once per city and
 * language. A city that was just open is already in the cache, so it costs no request.
 */
export function useSavedPlaceNames(): void {
  const language = useLanguage();
  const queryClient = useQueryClient();
  // A string, so that the component renders again only when the cities change.
  const unnamed = usePlacesStore(({ favorites, recents }) => {
    const places = [...favorites, ...recents].filter(place => !place.names?.[language]);
    return [...new Set(places.map(place => place.id))].sort((a, b) => a - b).join();
  });
  useQuery({
    queryKey: ['saved-place-names', language, unnamed],
    enabled: unnamed !== '',
    staleTime: Infinity,
    queryFn: async () => {
      const ids = unnamed.split(',').map(Number);
      const results = await Promise.allSettled(
        ids.map(id => queryClient.fetchQuery(placeQuery(id, language)))
      );
      const places = results.flatMap(result =>
        result.status === 'fulfilled' ? [result.value] : []
      );
      usePlacesStore.getState().addNames(places, language);
      const failed = results.find(result => result.status === 'rejected');
      // Asked again for what is still missing, also when the connection is back.
      if (failed) throw failed.reason;
      return null;
    }
  });
}

export function usePlaceSearch(query: string) {
  const trimmed = query.trim();
  const language = useLanguage();
  return useQuery({
    queryKey: ['place-search', language, trimmed.toLowerCase()],
    enabled: trimmed.length >= MIN_SEARCH_LENGTH,
    staleTime: FIVE_MINUTES,
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => searchPlaces(trimmed, language, signal)
  });
}

/** Temperatures next to saved cities, by place id. Secondary data: missing ones are left out. */
export function useCityTemperatures(places: SavedPlace[]): ReadonlyMap<number, number> {
  const unit = useUnits().temperature;
  // Sorted, so that reordering favorites doesn't ask again.
  const sorted = [...places].sort((a, b) => a.id - b.id);
  const { data = [] } = useQuery({
    queryKey: ['city-temperatures', unit, sorted.map(place => place.id).join()],
    enabled: sorted.length > 0,
    staleTime: FORECAST_REFRESH_MS,
    queryFn: async ({ signal }) => {
      const temperatures = await getCurrentTemperatures(sorted, unit, signal);
      return sorted.flatMap((place, index): [number, number][] => {
        const temperature = temperatures[index] ?? null;
        return temperature === null ? [] : [[place.id, temperature]];
      });
    }
  });
  return new Map(data);
}
