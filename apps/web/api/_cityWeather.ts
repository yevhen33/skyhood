// The forecast and air quality of a well-known city, for browsers that can't reach
// Open-Meteo. Google is one of them: Open-Meteo's robots.txt forbids it, and without this our pages
// have no weather in its eyes (#351). The CDN answers most requests.
// It takes a city's id and never coordinates, so nobody's location passes through our server.
// Part of the function city-preview.ts: the free plan of Vercel allows 12 functions (functions.test.ts).
import { LISTED_CITIES } from '../src/config/cities.js';
import { lookUpCoordinates } from '../src/lib/geocodedPlace.js';
import { timeZoneCityIds } from '../src/lib/timeZoneCities.js';
import {
  AIR_QUALITY_URL,
  airQualityParams,
  cityAirQualityPath,
  cityForecastPath,
  FORECAST_DAYS,
  FORECAST_URL,
  forecastParams,
  type ForecastUnits
} from '../src/lib/weatherUrls.js';

const SOURCE_TIMEOUT_MS = 6000;
/** Open-Meteo updates current conditions every 15 minutes. */
const CACHE_SECONDS = 15 * 60;
const ERROR_CACHE_SECONDS = 30;
const UNKNOWN_CACHE_SECONDS = 24 * 60 * 60;

const UNITS = {
  temperature: ['celsius', 'fahrenheit'],
  windSpeed: ['ms', 'kmh', 'mph'],
  precipitation: ['mm', 'inch']
} as const satisfies Record<keyof ForecastUnits, readonly string[]>;

/** Others are refused, so that nobody can use up our share of Open-Meteo with made-up ids. */
const CITY_IDS = new Set([...LISTED_CITIES.map(([id]) => id), ...timeZoneCityIds()]);

export function isWellKnownCity(id: number): boolean {
  return CITY_IDS.has(id);
}

type CityWeatherRequest =
  { data: 'air-quality'; id: number } | { data: 'forecast'; id: number; units: ForecastUnits };

/** Null for anything but the exact addresses the app asks for. */
export function parseRequest(url: URL): CityWeatherRequest | null {
  const asked = `${url.pathname}${url.search}`;
  const id = Number(url.searchParams.get('id'));
  if (!CITY_IDS.has(id)) return null;
  if (asked === cityAirQualityPath(id)) return { data: 'air-quality', id };

  const unit = (name: keyof ForecastUnits) =>
    UNITS[name].find(value => value === url.searchParams.get(name));
  const temperature = unit('temperature');
  const windSpeed = unit('windSpeed');
  const precipitation = unit('precipitation');
  if (!temperature || !windSpeed || !precipitation) return null;
  const units = { temperature, windSpeed, precipitation };
  return asked === cityForecastPath(id, units) ? { data: 'forecast', id, units } : null;
}

function json(body: unknown, status: number, cacheSeconds: number): Response {
  return Response.json(body, {
    status,
    headers: {
      // A browser or proxy keeps no error: "Retry" must reach us.
      'Cache-Control': status === 200 ? 'public, max-age=60' : 'no-store',
      'Vercel-CDN-Cache-Control': `max-age=${cacheSeconds}, stale-while-revalidate=${cacheSeconds}`
    }
  });
}

async function load(request: CityWeatherRequest): Promise<unknown> {
  const { latitude, longitude } = await lookUpCoordinates(request.id);
  const [base, params] =
    request.data === 'forecast'
      ? [FORECAST_URL, forecastParams(latitude, longitude, FORECAST_DAYS, request.units)]
      : [AIR_QUALITY_URL, airQualityParams(latitude, longitude)];
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
  const response = await fetch(url, { signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  // The app validates it, as it does the answers it gets from Open-Meteo itself.
  return response.json();
}

export async function cityWeather(url: URL): Promise<Response> {
  const asked = parseRequest(url);
  if (!asked) return json({ error: 'unknown_city' }, 404, UNKNOWN_CACHE_SECONDS);
  try {
    return json(await load(asked), 200, CACHE_SECONDS);
  } catch (error) {
    console.error('City weather failed', asked.data, asked.id, error);
    return json({ error: 'unavailable' }, 502, ERROR_CACHE_SECONDS);
  }
}
