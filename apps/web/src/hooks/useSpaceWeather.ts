import { useQuery } from '@tanstack/react-query';
import { fetchJson } from '../api/http';
import type { SpaceWeatherResponse } from '../lib/spaceWeatherSchema';

/** The server renews the data every 15 minutes, so asking more often brings nothing new. */
const STALE_TIME = 5 * 60 * 1000;
/** The current 3-hour period changes while the page stays open. */
const REFRESH_MS = 30 * 60 * 1000;

/** The planetary Kp index. The same for everyone: nothing about the user or the place is sent. */
export function useSpaceWeather() {
  return useQuery<SpaceWeatherResponse>({
    queryKey: ['space-weather'],
    staleTime: STALE_TIME,
    refetchInterval: REFRESH_MS,
    queryFn: ({ signal }) =>
      fetchJson('/api/space-weather', schemas => schemas.spaceWeatherResponseSchema, signal)
  });
}
