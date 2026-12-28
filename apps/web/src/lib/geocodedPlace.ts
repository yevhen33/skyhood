// Looks up a city by its id, for the Vercel functions in api/. Kept outside api/, where every file
// becomes a function.
import type { Language } from '../i18n/languages.js';

const GEOCODING_GET_URL = 'https://geocoding-api.open-meteo.com/v1/get';
export const LOOKUP_TIMEOUT_MS = 2500;

export interface GeocodedPlace {
  name: string;
  country?: string;
  region?: string;
  timezone?: string;
  population?: number;
}

/** Open-Meteo knows no place with this id. */
export class UnknownPlaceError extends Error {}

export function isPlaceId(id: string): boolean {
  return /^\d{1,10}$/.test(id);
}

function toGeocodedPlace(value: unknown): GeocodedPlace | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { name, country, admin1, timezone, population } = value as Record<string, unknown>;
  if (typeof name !== 'string' || name.length === 0) return undefined;
  const text = (field: unknown) => (typeof field === 'string' && field ? field : undefined);
  return {
    name,
    country: text(country),
    region: text(admin1),
    timezone: text(timezone),
    population: typeof population === 'number' && population > 0 ? population : undefined
  };
}

async function askGeocoder(id: string, language: Language): Promise<unknown> {
  const url = new URL(GEOCODING_GET_URL);
  url.search = new URLSearchParams({ id, language, format: 'json' }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) });
  if (response.status === 400 || response.status === 404) throw new UnknownPlaceError(id);
  if (!response.ok) throw new Error(`The geocoder answered ${response.status}`);
  return response.json();
}

/** Names come in `language` where Open-Meteo has them. */
export async function lookUpPlace(id: string, language: Language): Promise<GeocodedPlace> {
  const place = toGeocodedPlace(await askGeocoder(id, language));
  if (!place) throw new Error('Unexpected answer of the geocoder');
  return place;
}

export async function lookUpCoordinates(
  id: number
): Promise<{ latitude: number; longitude: number }> {
  const answer = await askGeocoder(String(id), 'en');
  const { latitude, longitude } = (answer ?? {}) as Record<string, unknown>;
  if (typeof latitude !== 'number' || typeof longitude !== 'number') {
    throw new Error('Unexpected answer of the geocoder');
  }
  return { latitude, longitude };
}
