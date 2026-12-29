import { en } from '../i18n/messages/en.js';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** Why the location is unknown; the UI translates it (en.geolocation, ru.geolocation). */
export type GeolocationFailure = 'denied' | 'unavailable' | 'timeout' | 'unsupported';

export class GeolocationUnavailableError extends Error {
  readonly reason: GeolocationFailure;

  constructor(reason: GeolocationFailure) {
    // The message stays English: it is for logs, not for users.
    super(en.geolocation[reason]);
    this.name = 'GeolocationUnavailableError';
    this.reason = reason;
  }
}

// GeolocationPositionError codes.
const FAILURE_BY_CODE: Record<number, GeolocationFailure> = {
  1: 'denied',
  2: 'unavailable',
  3: 'timeout'
};

/**
 * Two decimal places is roughly 1 km: plenty for a forecast and a city name, without
 * handing the user's exact position (often accurate to a few metres) to third-party APIs.
 */
export const COORDINATE_PRECISION = 2;

export function roundCoordinate(value: number, precision = COORDINATE_PRECISION): number {
  const factor = 10 ** precision;
  // `+ 0` normalises -0 (e.g. a longitude of -0.001) to 0.
  return Math.round(value * factor) / factor + 0;
}

/** Extra time for the user to answer the browser permission prompt. */
const PROMPT_GRACE_MS = 5_000;

export function getCurrentCoordinates(timeoutMs = 10_000): Promise<Coordinates> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return Promise.reject(new GeolocationUnavailableError('unsupported'));
  }

  return new Promise((resolve, reject) => {
    // The native `timeout` only starts once permission is granted, so an ignored permission
    // prompt would never settle. This guard covers the whole call.
    const guard = setTimeout(
      () => reject(new GeolocationUnavailableError('timeout')),
      timeoutMs + PROMPT_GRACE_MS
    );

    navigator.geolocation.getCurrentPosition(
      position => {
        clearTimeout(guard);
        resolve({
          latitude: roundCoordinate(position.coords.latitude),
          longitude: roundCoordinate(position.coords.longitude)
        });
      },
      error => {
        clearTimeout(guard);
        reject(new GeolocationUnavailableError(FAILURE_BY_CODE[error.code] ?? 'unavailable'));
      },
      { timeout: timeoutMs, maximumAge: 10 * 60 * 1000 }
    );
  });
}

export const LOCATION_ALLOWED_STORAGE_KEY = 'skyhood:location-allowed';

/**
 * Safari forgets the permission between visits and answers "prompt", so we remember that the
 * person has allowed it here before: then Home may ask without a click.
 */
export function wasLocationAllowed(): boolean {
  try {
    return localStorage.getItem(LOCATION_ALLOWED_STORAGE_KEY) === 'true';
  } catch {
    // Storage is blocked: ask only after a click.
    return false;
  }
}

export function rememberLocationAllowed(isAllowed: boolean): void {
  try {
    if (isAllowed) localStorage.setItem(LOCATION_ALLOWED_STORAGE_KEY, 'true');
    else localStorage.removeItem(LOCATION_ALLOWED_STORAGE_KEY);
  } catch {
    // Storage is blocked or full: the next visit needs a click.
  }
}

/** Undefined when the browser can't tell: no Permissions API, or not for the location. */
export async function queryLocationPermission(): Promise<PermissionStatus | undefined> {
  if (typeof navigator === 'undefined' || !navigator.permissions) return undefined;
  try {
    return await navigator.permissions.query({ name: 'geolocation' });
  } catch (error) {
    console.warn('Could not read the geolocation permission', error);
    return undefined;
  }
}
