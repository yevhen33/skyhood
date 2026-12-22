import { useCurrentPlace, useIsLocating, useLocate, usePlace } from '../../hooks/queries';
import type { Place } from '../../api/types';
import type { GeolocationFailure } from '../../lib/geolocation';
import { useSavedPlaces, type SavedPlace } from '../../store/placesStore';

/** `near` in the address when it's the user's own location: its coordinates never go there. */
export const MY_LOCATION = 'me';

interface NewsPlace {
  /** Undefined: worldwide, or the place isn't known (yet). */
  place: Place | undefined;
  isLoading: boolean;
  /** The user's location is wanted but unknown. `reason` is missing if they weren't asked yet. */
  locationProblem: { reason?: GeolocationFailure } | undefined;
  isLocationKnown: boolean;
  /** Asks the browser for the location, so call it only after a click. */
  locate: () => Promise<unknown>;
  /** Cities to pick from. */
  cities: SavedPlace[];
}

/** The place that `near` in the address of the News page stands for. */
export function useNewsPlace(near: string | null): NewsPlace {
  const favorites = useSavedPlaces('favorites');
  const recents = useSavedPlaces('recents');
  const isMine = near === MY_LOCATION;
  const cityId = near && /^\d{1,10}$/.test(near) ? Number(near) : undefined;

  const cities = [
    ...favorites,
    ...recents.filter(recent => !favorites.some(({ id }) => id === recent.id))
  ];
  const saved = cities.find(({ id }) => id === cityId);
  // A city from a link that isn't among the saved ones.
  const other = usePlace(saved ? undefined : cityId);

  // Only what the weather screen has already found out: opening this page never asks.
  const { data } = useCurrentPlace({ enabled: false });
  const locate = useLocate();
  const isLocating = useIsLocating();
  const isLocationKnown = data !== undefined && !data.fallbackReason;
  const reason = data?.fallbackReason === 'notAsked' ? undefined : data?.fallbackReason;
  if (isMine) {
    return {
      place: isLocationKnown ? data.place : undefined,
      isLoading: !isLocationKnown && isLocating,
      locationProblem: isLocationKnown || isLocating ? undefined : { reason },
      isLocationKnown,
      locate,
      cities
    };
  }
  return {
    place: saved ?? (cityId === undefined ? undefined : other.data),
    isLoading: !saved && other.isLoading,
    locationProblem: undefined,
    isLocationKnown,
    locate,
    cities:
      other.data && cityId !== undefined && !saved
        ? [{ ...other.data, id: cityId }, ...cities]
        : cities
  };
}
