// Vercel Function: link-preview bots don't run JS, so for them vercel.json rewrites
// /search/:id here and this returns index.html with the city's title and description.
// People never reach it: their /search/:id is the static SPA.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import { applyPageHead, fullTitle } from '../src/config/pageHead.js';

const GEOCODING_GET_URL = 'https://geocoding-api.open-meteo.com/v1/get';
const LOOKUP_TIMEOUT_MS = 2500;

export interface PreviewPlace {
  name: string;
  country?: string;
}

/** Open-Meteo knows no place with this id. */
class UnknownPlaceError extends Error {}

/** "Lviv, Ukraine"; just "Lviv" when the API gives no country. */
export function placeLabel(place: PreviewPlace): string {
  return place.country && place.country !== place.name
    ? `${place.name}, ${place.country}`
    : place.name;
}

export function cityHead(place: PreviewPlace, url: string) {
  const label = placeLabel(place);
  return {
    title: fullTitle(`Weather in ${label}`),
    description: `Current weather, hourly and 14-day forecasts and air quality for ${label}.`,
    url
  };
}

function isPreviewPlace(value: unknown): value is PreviewPlace {
  if (typeof value !== 'object' || value === null) return false;
  const { name, country } = value as Record<string, unknown>;
  return (
    typeof name === 'string' &&
    name.length > 0 &&
    (country === undefined || typeof country === 'string')
  );
}

async function lookUpPlace(id: string): Promise<PreviewPlace> {
  const url = new URL(GEOCODING_GET_URL);
  url.search = new URLSearchParams({ id, language: 'en', format: 'json' }).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) });
  if (response.status === 400 || response.status === 404) throw new UnknownPlaceError(id);
  if (!response.ok) throw new Error(`The geocoder answered ${response.status}`);
  const body: unknown = await response.json();
  if (!isPreviewPlace(body)) throw new Error('Unexpected answer of the geocoder');
  return body;
}

function html(body: string, cacheSeconds: number, status = 200): Response {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // Shared by every bot asking for this city; names don't change.
      'Cache-Control': `public, max-age=0, s-maxage=${cacheSeconds}, stale-while-revalidate=86400`,
      // vercel.json matches headers on the requested path (/search/:id), not on this function,
      // so its `no-cache` rule overrides Cache-Control. Vercel's CDN reads this header first.
      'Vercel-CDN-Cache-Control': `max-age=${cacheSeconds}, stale-while-revalidate=86400`
    }
  });
}

export async function GET(request: Request): Promise<Response> {
  const requestUrl = new URL(request.url);
  let indexHtml: string;
  try {
    const index = await fetch(new URL('/index.html', requestUrl.origin), {
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
    });
    if (!index.ok) return new Response('Not found', { status: 404 });
    indexHtml = await index.text();
  } catch (error) {
    // Not cached anywhere, so the next bot gets a real preview.
    console.error('City preview page failed', error);
    return new Response('Unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const id = requestUrl.searchParams.get('id') ?? '';
  if (!/^\d{1,10}$/.test(id)) return html(indexHtml, 3600, 404);

  try {
    const place = await lookUpPlace(id);
    const pageUrl = `${requestUrl.origin}/search/${id}`;
    return html(applyPageHead(indexHtml, cityHead(place, pageUrl)), 7 * 86400);
  } catch (error) {
    // The app shows its own "not found" state; search engines need the status.
    if (error instanceof UnknownPlaceError) return html(indexHtml, 3600, 404);
    // A slow or failing geocoder must not break the link preview: fall back to the generic one.
    console.error('City preview lookup failed', id, error);
    return html(indexHtml, 60);
  }
}
