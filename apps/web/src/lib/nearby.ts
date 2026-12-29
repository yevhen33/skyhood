import type { Coordinates } from './geolocation.js';
import type { NewsEvent } from './newsSchema.js';

const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** The distance along the surface of the Earth (haversine formula). */
export function distanceKm(from: Coordinates, to: Coordinates): number {
  const latitude = toRadians(to.latitude - from.latitude);
  const longitude = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(latitude / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(longitude / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

export interface EventAtDistance {
  event: NewsEvent;
  distance: number;
}

export function withDistance(events: NewsEvent[], place: Coordinates): EventAtDistance[] {
  return events.map(event => ({ event, distance: distanceKm(place, event) }));
}

/** How far away an event can still be felt or change the weather, in km. */
function reach({ type, isMajor }: NewsEvent): number {
  switch (type) {
    case 'earthquake':
      return isMajor ? 700 : 300;
    case 'storm':
      return isMajor ? 800 : 500;
    case 'flood':
      return isMajor ? 500 : 300;
    case 'wildfire':
      // Smoke travels far.
      return isMajor ? 400 : 200;
    case 'volcano':
      return 150;
  }
}

/** Events that matter at this place: for the weather screen, where most people need none. */
export function eventsInReach(events: NewsEvent[], place: Coordinates): EventAtDistance[] {
  return withDistance(events, place).filter(({ event, distance }) => distance <= reach(event));
}
