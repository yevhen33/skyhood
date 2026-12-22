import { onlineManager, type QueryClient } from '@tanstack/react-query';
import { CURRENT_PLACE_QUERY_KEY, type CurrentPlace } from '../hooks/queries';
import { queryLocationPermission } from '../lib/geolocation';

/**
 * Checks the place saved by the last visit, once, when the app starts. A refusal is kept, so that
 * nobody is asked on every visit, unless the browser has been allowed to tell the location since.
 */
export async function refreshRestoredPlace(queryClient: QueryClient): Promise<void> {
  const restored = queryClient
    .getQueriesData<CurrentPlace>({ queryKey: CURRENT_PLACE_QUERY_KEY })
    .flatMap(([, place]) => (place ? [place] : []));
  if (restored.length === 0) return;

  if (restored.some(place => place.fallbackReason)) {
    const permission = await queryLocationPermission();
    if (permission?.state === 'granted') {
      await queryClient.resetQueries({ queryKey: CURRENT_PLACE_QUERY_KEY });
    }
    return;
  }
  // It shows instantly; when online, detect it again in the background in case the user has moved.
  if (onlineManager.isOnline()) {
    await queryClient.invalidateQueries({ queryKey: CURRENT_PLACE_QUERY_KEY });
  }
}
