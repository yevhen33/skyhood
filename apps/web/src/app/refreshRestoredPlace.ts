import { onlineManager, type QueryClient } from '@tanstack/react-query';
import { CURRENT_PLACE_QUERY_KEY, type CurrentPlace } from '../hooks/queries';
import { getCurrentCoordinates, queryLocationPermission } from '../lib/geolocation';

/**
 * Checks the place saved by the last visit, once, when the app starts. A refusal is kept, so that
 * nobody is asked on every visit, unless the browser has been allowed to tell the location since.
 * Offline everything stays: a new place would have no forecast.
 */
export async function refreshRestoredPlace(queryClient: QueryClient): Promise<void> {
  const restored = queryClient
    .getQueriesData<CurrentPlace>({ queryKey: CURRENT_PLACE_QUERY_KEY })
    .flatMap(([, place]) => (place ? [place] : []));
  if (restored.length === 0 || !onlineManager.isOnline()) return;

  if (restored.some(place => place.fallbackReason)) {
    const permission = await queryLocationPermission();
    if (permission?.state !== 'granted') {
      // Asks nothing: a favorite added or a time zone crossed since then can change the city.
      await queryClient.invalidateQueries({ queryKey: CURRENT_PLACE_QUERY_KEY });
      return;
    }
    try {
      // The system can still refuse what the site is allowed: then the saved forecast stays.
      await getCurrentCoordinates();
    } catch {
      return;
    }
    // Asks once more, and the browser answers at once with the position it has just found.
    await queryClient.resetQueries({ queryKey: CURRENT_PLACE_QUERY_KEY });
    return;
  }
  // It shows instantly; detect it again in the background in case the user has moved.
  await queryClient.invalidateQueries({ queryKey: CURRENT_PLACE_QUERY_KEY });
}
