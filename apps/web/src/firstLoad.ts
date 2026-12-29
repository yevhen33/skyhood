// Runs before the app: a small script of its own (vite.config.ts), which arrives long before the rest.
// On a slow phone the code, the city, its forecast and the weather screen used to wait for each other.
// Here the last three start at once. It asks for exactly what the app is about to ask for; a wrong guess
// only means that the app sends its own request. It must import nothing big: see the group "start".
import { addressLanguage, withoutLanguage } from './config/languagePaths';
import { detectLanguage, isLanguage, type Language } from './i18n/languages';
import { firstRequests, request, type Answer } from './lib/firstRequests';
import { defaultUnitsForLocale, sanitizeUnits } from './lib/unitDefaults';
import {
  buildUrl,
  FORECAST_DAYS,
  FORECAST_URL,
  forecastParams,
  placeUrl,
  REQUEST_TIMEOUT_MS
} from './lib/weatherUrls';

/** Later the app is better off with fresh data. */
const USEFUL_MS = 30_000;

function sendFirst(url: string): Promise<Answer> {
  const answer = request(url, AbortSignal.timeout(REQUEST_TIMEOUT_MS));
  firstRequests.set(url, answer);
  setTimeout(() => firstRequests.delete(url), USEFUL_MS);
  return answer;
}

interface Coordinates {
  latitude: number;
  longitude: number;
}

/** What a store of the app has saved. The keys are those of src/store: importing them brings zustand. */
function savedState(key: string): Record<string, unknown> {
  const stored: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
  const state = typeof stored === 'object' && stored && 'state' in stored ? stored.state : null;
  return typeof state === 'object' && state ? (state as Record<string, unknown>) : {};
}

function toCoordinates(value: unknown): Coordinates | null {
  if (typeof value !== 'object' || value === null) return null;
  const { latitude, longitude } = value as Record<string, unknown>;
  return typeof latitude === 'number' && typeof longitude === 'number'
    ? { latitude, longitude }
    : null;
}

function currentLanguage(): Language {
  const { language } = savedState('skyhood:language');
  return (
    addressLanguage(window.location) ??
    (isLanguage(language) ? language : detectLanguage(navigator.language))
  );
}

async function cityCoordinates(id: number, language: Language): Promise<Coordinates | null> {
  const { response, text } = await sendFirst(placeUrl(id, language));
  return response.ok ? toCoordinates(JSON.parse(text)) : null;
}

/** The city that stands in on Home, or null when the person's own location is about to be used. */
async function homeCoordinates(): Promise<Coordinates | null> {
  const permission = await navigator.permissions?.query({ name: 'geolocation' });
  if (permission?.state === 'granted') return null;
  if (permission?.state !== 'denied' && localStorage.getItem('skyhood:location-allowed')) {
    return null;
  }
  const { favorites } = savedState('skyhood:places');
  if (Array.isArray(favorites) && favorites.length > 0) return toCoordinates(favorites[0]);
  const { cityOfTimeZone } = await import('./lib/timeZoneCities');
  return toCoordinates(cityOfTimeZone(new Intl.DateTimeFormat().resolvedOptions().timeZone));
}

/** What the app needs next, whichever city it is. It loads the same again and tells about a failure. */
function loadCode(isCityPage: boolean): void {
  void Promise.allSettled([
    import('./components/WeatherView/LoadedWeather'),
    import('./api/schemas'),
    isCityPage && import('./pages/CityPage/CityPage')
  ]);
}

export async function startFirstLoad(): Promise<void> {
  const path = withoutLanguage(window.location.pathname);
  const id = /^\/search\/(\d+)\/?$/.exec(path)?.[1];
  if (path !== '/' && !id) return;
  try {
    const language = currentLanguage();
    if (language === 'uk') void import('./i18n/messages/uk').catch(() => undefined);
    if (language === 'ru') void import('./i18n/messages/ru').catch(() => undefined);
    // Someone who was here before sees the saved forecast at once, and maybe needs no new one.
    const isKnown = localStorage.getItem('skyhood:query-cache') !== null;
    const coordinates = isKnown
      ? null
      : await (id ? cityCoordinates(Number(id), language) : homeCoordinates());
    if (coordinates) {
      const units = sanitizeUnits(
        savedState('skyhood:units'),
        defaultUnitsForLocale(navigator.language || 'en')
      );
      const { latitude, longitude } = coordinates;
      const params = forecastParams(latitude, longitude, FORECAST_DAYS, units);
      // The app handles a failure.
      sendFirst(buildUrl(FORECAST_URL, params)).catch(() => undefined);
    }
    // Only now: earlier it would take the connection from the app, and the first paint would wait.
    loadCode(id !== undefined);
  } catch {
    // Offline, or the storage is blocked or damaged. The app asks by itself and shows what is wrong.
  }
}

void startFirstLoad();
