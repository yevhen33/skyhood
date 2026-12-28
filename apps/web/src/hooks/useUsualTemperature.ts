import { useQuery } from '@tanstack/react-query';
import { getUsualTemperature } from '../api/archive';
import type { Place } from '../api/types';
import { useUnits } from '../store/unitsStore';

/** `date` is the local day of the place. An extra: without an answer nothing is shown. */
export function useUsualTemperature({ latitude, longitude }: Place, date: string) {
  const unit = useUnits().temperature;
  return useQuery({
    queryKey: ['usual-temperature', latitude, longitude, date, unit],
    // Past years don't change.
    staleTime: Infinity,
    queryFn: ({ signal }) => getUsualTemperature(latitude, longitude, date, unit, signal)
  });
}
