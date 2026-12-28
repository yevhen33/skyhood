// Vercel Function: link-preview bots don't run JS, so for them vercel.json rewrites
// /search/:id, /uk/search/:id and /ru/search/:id here, and this returns index.html with the city's title and description.
// People never reach it: their /search/:id is the static SPA.
// With `data` it answers the app with a city's weather instead: see _cityWeather.ts.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import {
  appendToHead,
  applyNoScript,
  applyPageHead,
  APP_NAME,
  breadcrumbStructuredData,
  escapeHtml,
  fullTitle
} from '../src/config/pageHead.js';
import { alternates, localizedPath } from '../src/config/languagePaths.js';
import {
  cityPicturePath,
  LINK_TEXTS,
  linkLanguage,
  sharedCityPath
} from '../src/config/sharedLinks.js';
import type { Language } from '../src/i18n/languages.js';
import { cityWeather } from './_cityWeather.js';
import {
  isPlaceId,
  LOOKUP_TIMEOUT_MS,
  lookUpPlace,
  UnknownPlaceError,
  type GeocodedPlace
} from '../src/lib/geocodedPlace.js';

/** "Lviv, Ukraine"; just "Lviv" when the API gives no country. */
export function placeLabel(place: GeocodedPlace): string {
  return place.country && place.country !== place.name
    ? `${place.name}, ${place.country}`
    : place.name;
}

export function cityHead(place: GeocodedPlace, id: string, origin: string, language: Language) {
  const label = placeLabel(place);
  const texts = LINK_TEXTS[language];
  return {
    language,
    title: fullTitle(texts.cityPageTitle(place.name)),
    description: texts.cityDescription(label),
    url: `${origin}${sharedCityPath(id, language)}`,
    alternates: alternates(`/search/${id}`, origin),
    picture: {
      url: `${origin}${cityPicturePath(id, language)}`,
      alt: fullTitle(texts.cityTitle(place.name))
    }
  };
}

/** The text of the page for bots that don't run JS. */
export function cityText(place: GeocodedPlace, language: Language): string {
  const texts = LINK_TEXTS[language];
  const { region, timezone, population } = place;
  const facts = [
    region && region !== place.name && `${texts.region}: ${region}`,
    population && `${texts.population}: ${population.toLocaleString(language)}`,
    timezone && `${texts.timeZone}: ${timezone}`
  ].filter(fact => typeof fact === 'string');
  const label = placeLabel(place);
  return [
    `<h1>${escapeHtml(texts.cityTitle(label))}</h1>`,
    `<p>${escapeHtml(texts.cityDescription(label))}</p>`,
    facts.length > 0
      ? `<ul>${facts.map(fact => `<li>${escapeHtml(fact)}</li>`).join('')}</ul>`
      : '',
    `<p><a href="${localizedPath('/search', language)}">${texts.otherCities}</a></p>`
  ].join('');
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
  if (requestUrl.searchParams.has('data')) return cityWeather(requestUrl);
  let indexHtml: string;
  try {
    const index = await fetch(new URL('/index.html', requestUrl.origin), {
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
    });
    // Also a 404: the page is part of every deployment, so its absence says nothing about the city.
    if (!index.ok) throw new Error(`Status ${index.status}`);
    indexHtml = await index.text();
  } catch (error) {
    // Not cached anywhere, so the next bot gets a real preview.
    console.error('City preview page failed', error);
    return new Response('Unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  const id = requestUrl.searchParams.get('id') ?? '';
  if (!isPlaceId(id)) return html(indexHtml, 3600, 404);

  try {
    const language = linkLanguage(requestUrl.searchParams);
    const place = await lookUpPlace(id, language);
    const page = applyNoScript(indexHtml, cityText(place, language));
    const withHead = applyPageHead(page, cityHead(place, id, requestUrl.origin, language));
    const breadcrumb = breadcrumbStructuredData([
      { name: APP_NAME, url: `${requestUrl.origin}${localizedPath('/', language)}` },
      { name: placeLabel(place), url: `${requestUrl.origin}${sharedCityPath(id, language)}` }
    ]);
    return html(appendToHead(withHead, breadcrumb), 7 * 86400);
  } catch (error) {
    // The app shows its own "not found" state; search engines need the status.
    if (error instanceof UnknownPlaceError) return html(indexHtml, 3600, 404);
    // A slow or failing geocoder must not break the link preview: fall back to the generic one.
    console.error('City preview lookup failed', id, error);
    return html(indexHtml, 60);
  }
}
