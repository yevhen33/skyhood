import { useQuery } from '@tanstack/react-query';
import { fetchJson } from '../api/http';
import type { RainMapResponse } from '../lib/rainMapSchema';

const STALE_TIME = 5 * 60 * 1000;

/** The hours the map can show. The same for everyone: nothing about the place is sent. */
export function useRainMap() {
  return useQuery<RainMapResponse>({
    queryKey: ['rain-map'],
    staleTime: STALE_TIME,
    // The hours go on while the page is open or in the background.
    refetchInterval: 15 * 60 * 1000,
    refetchOnWindowFocus: true,
    queryFn: ({ signal }) =>
      fetchJson('/api/rain-map', schemas => schemas.rainMapResponseSchema, signal)
  });
}
