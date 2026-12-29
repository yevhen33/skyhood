import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Place } from '../api/types';
import { useLanguage } from '../i18n';
import { LANGUAGES, type Language } from '../i18n/languages';

export const PLACES_STORAGE_KEY = 'skyhood:places';
export const MAX_RECENT_PLACES = 5;
export const MAX_FAVORITE_PLACES = 12;
/** Lists of several devices may be longer together (#73): this only stops a broken entry. */
const MAX_STORED_FAVORITES = 200;

/** A place that can be opened again by id (/search/:id). */
export type SavedPlace = Place & {
  id: number;
  /** Its names per language, as far as they are known (useSavedPlaceNames fetches them). */
  names?: PlaceNames;
};

type PlaceName = Pick<Place, 'name' | 'region' | 'country'>;
type PlaceNames = Partial<Record<Language, PlaceName>>;

interface PlacesState {
  favorites: SavedPlace[];
  recents: SavedPlace[];
  /** The favorite removed last and where it was, so that it can be put back. */
  lastRemoved: { place: SavedPlace; index: number; wasLonger?: boolean } | null;
  /** The city that didn't fit into a full list. A new object each time, so that it's told again. */
  refused: { place: SavedPlace } | null;
  toggleFavorite: (place: SavedPlace) => void;
  removeFavorite: (id: number) => void;
  undoRemove: () => void;
  dismissNotice: () => void;
  moveFavorite: (id: number, direction: -1 | 1) => void;
  addRecent: (place: SavedPlace) => void;
  clearRecents: () => void;
  /** Adds the names of `places` in `language` to their saved copies. */
  addNames: (places: Place[], language: Language) => void;
}

function toSavedPlace(place: SavedPlace): SavedPlace {
  const { id, name, country, region, timezone, latitude, longitude, names } = place;
  return { id, name, country, region, timezone, latitude, longitude, names };
}

/** The place to save, with the names already known from the lists. */
function withKnownNames(
  place: SavedPlace,
  { favorites, recents }: Pick<PlacesState, 'favorites' | 'recents'>
): SavedPlace {
  const known = [...favorites, ...recents].find(({ id }) => id === place.id);
  return toSavedPlace({ ...place, names: place.names ?? known?.names });
}

function sanitizeNames(value: unknown): PlaceNames | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const names: PlaceNames = {};
  for (const language of LANGUAGES) {
    const entry = (value as Record<string, unknown>)[language];
    if (typeof entry !== 'object' || entry === null) continue;
    const { name, region, country } = entry as Record<string, unknown>;
    if (typeof name !== 'string') continue;
    names[language] = {
      name,
      region: typeof region === 'string' ? region : undefined,
      country: typeof country === 'string' ? country : undefined
    };
  }
  return names;
}

function isSavedPlace(value: unknown): value is SavedPlace {
  if (typeof value !== 'object' || value === null) return false;
  const place = value as Record<string, unknown>;
  return (
    typeof place.id === 'number' &&
    typeof place.name === 'string' &&
    typeof place.latitude === 'number' &&
    typeof place.longitude === 'number'
  );
}

function sanitizeList(value: unknown, max: number): SavedPlace[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  return value
    .filter(isSavedPlace)
    .filter(place => !seen.has(place.id) && Boolean(seen.add(place.id)))
    .slice(0, max)
    .map(place => toSavedPlace({ ...place, names: sanitizeNames(place.names) }));
}

/** Drops malformed or duplicate entries from storage instead of crashing the UI. */
export function sanitizePlaces(stored: unknown): Pick<PlacesState, 'favorites' | 'recents'> {
  const value = typeof stored === 'object' && stored !== null ? stored : {};
  return {
    favorites: sanitizeList('favorites' in value ? value.favorites : [], MAX_STORED_FAVORITES),
    recents: sanitizeList('recents' in value ? value.recents : [], MAX_RECENT_PLACES)
  };
}

export const usePlacesStore = create<PlacesState>()(
  persist(
    set => ({
      favorites: [],
      recents: [],
      lastRemoved: null,
      refused: null,
      toggleFavorite: place =>
        set(state => {
          const { favorites, lastRemoved } = state;
          const index = favorites.findIndex(favorite => favorite.id === place.id);
          const wasLonger = favorites.length > MAX_FAVORITE_PLACES;
          if (index !== -1) {
            return {
              // Offers to undo it: a list this long would refuse the city.
              ...(wasLonger && {
                lastRemoved: { place: favorites[index] ?? place, index, wasLonger }
              }),
              favorites: favorites.filter(favorite => favorite.id !== place.id),
              refused: null
            };
          }
          const isBack = lastRemoved?.wasLonger && lastRemoved.place.id === place.id;
          if (favorites.length >= MAX_FAVORITE_PLACES && !isBack) {
            return { refused: { place }, lastRemoved: null };
          }
          return {
            favorites: [...favorites, withKnownNames(place, state)],
            lastRemoved: isBack ? null : lastRemoved,
            refused: null
          };
        }),
      removeFavorite: id =>
        set(state => {
          const index = state.favorites.findIndex(favorite => favorite.id === id);
          const place = state.favorites[index];
          if (!place) return state;
          return {
            favorites: state.favorites.filter(favorite => favorite.id !== id),
            lastRemoved: { place, index, wasLonger: state.favorites.length > MAX_FAVORITE_PLACES },
            refused: null
          };
        }),
      undoRemove: () =>
        set(({ favorites, lastRemoved }) => {
          if (!lastRemoved) return {};
          const { place, index, wasLonger } = lastRemoved;
          // It may have been added again from the city page in the meantime.
          if (favorites.some(favorite => favorite.id === place.id)) return { lastRemoved: null };
          if (favorites.length >= MAX_FAVORITE_PLACES && !wasLonger) {
            return { lastRemoved: null, refused: { place } };
          }
          return {
            favorites: [...favorites.slice(0, index), place, ...favorites.slice(index)],
            lastRemoved: null
          };
        }),
      dismissNotice: () => set({ lastRemoved: null, refused: null }),
      moveFavorite: (id, direction) =>
        set(state => {
          const from = state.favorites.findIndex(favorite => favorite.id === id);
          const to = from + direction;
          if (from === -1 || to < 0 || to >= state.favorites.length) return state;
          const favorites = [...state.favorites];
          const [moved] = favorites.splice(from, 1);
          if (moved) favorites.splice(to, 0, moved);
          return { favorites };
        }),
      addRecent: place =>
        set(state => ({
          recents: [
            withKnownNames(place, state),
            ...state.recents.filter(recent => recent.id !== place.id)
          ].slice(0, MAX_RECENT_PLACES)
        })),
      clearRecents: () => set({ recents: [] }),
      addNames: (places, language) =>
        set(({ favorites, recents }) => {
          const rename = (saved: SavedPlace): SavedPlace => {
            const place = places.find(({ id }) => id === saved.id);
            if (!place) return saved;
            const { name, region, country } = place;
            return { ...saved, names: { ...saved.names, [language]: { name, region, country } } };
          };
          return { favorites: favorites.map(rename), recents: recents.map(rename) };
        })
    }),
    {
      name: PLACES_STORAGE_KEY,
      partialize: ({ favorites, recents }) => ({ favorites, recents }),
      merge: (persisted, current) => ({ ...current, ...sanitizePlaces(persisted) })
    }
  )
);

export function useIsFavorite(id: number | undefined): boolean {
  return usePlacesStore(
    state => id !== undefined && state.favorites.some(place => place.id === id)
  );
}

/** A saved list with names in the current language; the ones it was saved with stand in. */
export function useSavedPlaces(list: 'favorites' | 'recents'): SavedPlace[] {
  const language = useLanguage();
  return usePlacesStore(state => state[list]).map(place => ({
    ...place,
    ...place.names?.[language]
  }));
}
