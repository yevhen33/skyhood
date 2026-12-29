import { LISTED_CITIES, type ListedCity } from '../config/cities.js';
import type { Coordinates } from './geolocation.js';
import { distanceKm } from './nearby.js';

/** Further away nobody would call a city nearby. */
const MAX_DISTANCE_KM = 800;

/** The closest listed cities, the nearest first, without the city itself. */
export function nearbyCities(
  place: Coordinates & { id?: number },
  maxCount: number
): readonly ListedCity[] {
  return LISTED_CITIES.filter(([id]) => id !== place.id)
    .map(city => ({
      city,
      distance: distanceKm(place, { latitude: city[5], longitude: city[6] })
    }))
    .filter(({ distance }) => distance <= MAX_DISTANCE_KM)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, maxCount)
    .map(({ city }) => city);
}
