// Vercel Function: many bots don't run JS (link previews, most AI assistants), so for them vercel.json
// rewrites /search/:id, /news and /forum in every language here, and this returns index.html with the
// title, the description and the text of that page: the weather of the city, the news with `page=news`,
// the forum with `page=forum`. `page=forum-sitemap` is /forum-sitemap.xml.
// People never reach it: theirs is the static SPA.
// With `data` it answers the app with a city's weather instead: see _cityWeather.ts.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import {
  appendToHead,
  applyBotText,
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
  sharedCityPath,
  sharePicturePath
} from '../src/config/sharedLinks.js';
import type { Language } from '../src/i18n/languages.js';
import type { Forecast } from '../src/api/types.js';
import { isListedCity, loadCityForecast, nearbyLinks, weatherText } from './_cityPage.js';
import { cityWeather } from './_cityWeather.js';
import { forumList, forumSitemap, forumThread, isForumOpen, NoThreadError } from './_forumPage.js';
import { FORUM_PATH, threadPath } from '../src/config/forumPaths.js';
import { loadNews, newsText, PAGE_MESSAGES } from './_newsPage.js';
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
export function cityText(
  place: GeocodedPlace,
  language: Language,
  { id, forecast }: { id?: number; forecast?: Forecast } = {}
): string {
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
    forecast ? weatherText(forecast, place.name, language) : '',
    facts.length > 0
      ? `<ul>${facts.map(fact => `<li>${escapeHtml(fact)}</li>`).join('')}</ul>`
      : '',
    id === undefined ? '' : nearbyLinks(id, language),
    `<p><a href="${localizedPath('/search', language)}">${texts.otherCities}</a></p>`
  ].join('');
}

const DAY_SECONDS = 24 * 60 * 60;
/** Its weather or news didn't load: may be back soon. */
const INCOMPLETE_SECONDS = 5 * 60;

/** `staleSeconds`: how long after that a copy is still good enough while a new one is made. */
function html(
  body: string,
  cacheSeconds: number,
  { status = 200, staleSeconds = DAY_SECONDS } = {}
) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // Shared by every bot asking for this page.
      'Cache-Control': `public, max-age=0, s-maxage=${cacheSeconds}, stale-while-revalidate=${staleSeconds}`,
      // vercel.json matches headers on the requested path (/search/:id), not on this function,
      // so its `no-cache` rule overrides Cache-Control. Vercel's CDN reads this header first.
      'Vercel-CDN-Cache-Control': `max-age=${cacheSeconds}, stale-while-revalidate=${staleSeconds}`
    }
  });
}

/** Null instead of an error: a page without its live part is better than none. */
function orNull<T>(what: string, data: Promise<T>): Promise<T | null> {
  return data.catch((error: unknown) => {
    console.error(`${what} for bots failed`, error);
    return null;
  });
}

async function newsPage(indexHtml: string, { origin }: URL, language: Language): Promise<Response> {
  const loaded = await orNull('The news', loadNews(origin));
  const { title, description } = PAGE_MESSAGES[language].news.meta;
  const page = applyPageHead(applyBotText(indexHtml, newsText(loaded?.news ?? null, language)), {
    language,
    title: fullTitle(title),
    description,
    url: `${origin}${localizedPath('/news', language)}`,
    alternates: alternates('/news', origin),
    picture: { url: `${origin}${sharePicturePath(language)}`, alt: fullTitle(title) }
  });
  const seconds = loaded?.freshSeconds ?? INCOMPLETE_SECONDS;
  return html(page, seconds, { staleSeconds: seconds });
}

/** Short, and no old copy: what was deleted or hidden has to be gone soon. */
const FORUM_SECONDS = 5 * 60;
const SITEMAP_SECONDS = 60 * 60;
const THREAD_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

async function forumPage(indexHtml: string, url: URL, language: Language): Promise<Response> {
  const { origin, searchParams } = url;
  const id = searchParams.get('thread');
  if (!isForumOpen() || (id !== null && !THREAD_ID.test(id)))
    return html(indexHtml, FORUM_SECONDS, { status: 404, staleSeconds: 0 });
  try {
    const { title, description, content, data } =
      id === null ? await forumList(language) : await forumThread(id, language, origin);
    const path = id === null ? FORUM_PATH : threadPath(id);
    const page = applyPageHead(applyBotText(indexHtml, content), {
      language,
      title: fullTitle(title),
      description,
      url: `${origin}${localizedPath(path, language)}`,
      alternates: alternates(path, origin),
      picture: { url: `${origin}${sharePicturePath(language)}`, alt: fullTitle(title) }
    });
    return html(data ? appendToHead(page, data) : page, FORUM_SECONDS, { staleSeconds: 0 });
  } catch (error) {
    if (error instanceof NoThreadError)
      return html(indexHtml, FORUM_SECONDS, { status: 404, staleSeconds: 0 });
    console.error('The forum for bots failed', error);
    // Not a page without its text: a search engine would keep it. It asks again after a 503.
    return new Response('Unavailable', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

async function sitemap({ origin }: URL): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  if (!isForumOpen()) return new Response('Not found', { status: 404, headers });
  try {
    return new Response(await forumSitemap(origin), {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Vercel-CDN-Cache-Control': `max-age=${SITEMAP_SECONDS}`
      }
    });
  } catch (error) {
    console.error('The sitemap of the forum failed', error);
    return new Response('Unavailable', { status: 503, headers });
  }
}

export async function GET(request: Request): Promise<Response> {
  const requestUrl = new URL(request.url);
  if (requestUrl.searchParams.has('data')) return cityWeather(requestUrl);
  if (requestUrl.searchParams.get('page') === 'forum-sitemap') return sitemap(requestUrl);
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

  const language = linkLanguage(requestUrl.searchParams);
  if (requestUrl.searchParams.get('page') === 'news')
    return newsPage(indexHtml, requestUrl, language);
  if (requestUrl.searchParams.get('page') === 'forum')
    return forumPage(indexHtml, requestUrl, language);

  const id = requestUrl.searchParams.get('id') ?? '';
  if (!isPlaceId(id)) return html(indexHtml, 3600, { status: 404 });

  try {
    const cityId = Number(id);
    const [place, weather] = await Promise.all([
      lookUpPlace(id, language),
      orNull('The weather', loadCityForecast(cityId))
    ]);
    const page = applyBotText(
      indexHtml,
      cityText(place, language, { id: cityId, forecast: weather?.forecast })
    );
    const withHead = applyPageHead(page, cityHead(place, id, requestUrl.origin, language));
    const breadcrumb = breadcrumbStructuredData([
      { name: APP_NAME, url: `${requestUrl.origin}${localizedPath('/', language)}` },
      { name: placeLabel(place), url: `${requestUrl.origin}${sharedCityPath(id, language)}` }
    ]);
    const fullPage = appendToHead(withHead, breadcrumb);
    if (!isListedCity(cityId)) return html(fullPage, 7 * DAY_SECONDS);
    // No old copy: the weather of yesterday is worse than a moment of waiting.
    return html(fullPage, weather?.freshSeconds ?? INCOMPLETE_SECONDS, { staleSeconds: 0 });
  } catch (error) {
    // The app shows its own "not found" state; search engines need the status.
    if (error instanceof UnknownPlaceError) return html(indexHtml, 3600, { status: 404 });
    // A slow or failing geocoder must not break the link preview: fall back to the generic one.
    console.error('City preview lookup failed', id, error);
    return html(indexHtml, 60);
  }
}
