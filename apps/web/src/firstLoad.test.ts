import { getForecast, getPlaceById } from './api/openMeteo';
import { startFirstLoad } from './firstLoad';
import { firstRequests } from './lib/firstRequests';
import { cityOfTimeZone } from './lib/timeZoneCities';
import { FORECAST_DAYS } from './lib/weatherUrls';
import { LANGUAGE_STORAGE_KEY } from './store/languageStore';
import { LOCATION_ALLOWED_STORAGE_KEY } from './lib/geolocation';
import { PLACES_STORAGE_KEY } from './store/placesStore';
import { UNITS_STORAGE_KEY, useUnitsStore, type Units } from './store/unitsStore';
import { QUERY_CACHE_STORAGE_KEY } from './app/queryClient';
import { kyivResult, lvivResult, makeForecastResponse } from './test/fixtures';
import { jsonResponse, mockFetch } from './test/utils';

const TIME_ZONE = 'Europe/Kyiv';
const FAHRENHEIT: Units = {
  temperature: 'fahrenheit',
  windSpeed: 'mph',
  precipitation: 'inch',
  pressure: 'inhg'
};

function save(key: string, state: unknown): void {
  localStorage.setItem(key, JSON.stringify({ state, version: 0 }));
}

function setPermission(state: PermissionState): void {
  vi.stubGlobal('navigator', {
    language: 'en-US',
    onLine: true,
    permissions: { query: () => Promise.resolve({ state }) }
  });
}

function mockWeather() {
  return mockFetch({
    'geocoding-api.open-meteo.com/v1/get': () => jsonResponse(lvivResult),
    'api.open-meteo.com/v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS))
  });
}

beforeEach(() => {
  localStorage.clear();
  firstRequests.clear();
  window.history.replaceState(null, '', '/');
  setPermission('prompt');
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
    timeZone: TIME_ZONE
  } as Intl.ResolvedDateTimeFormatOptions);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('startFirstLoad', () => {
  // The addresses have to match to the letter: otherwise everyone asks twice.
  it('sends the very requests of a city page, which the app then picks up', async () => {
    window.history.replaceState(null, '', '/uk/search/702550');
    save(UNITS_STORAGE_KEY, FAHRENHEIT);
    const fetchMock = mockWeather();
    await startFirstLoad();
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const place = await getPlaceById(702550, 'uk');
    await getForecast(place, FORECAST_DAYS, FAHRENHEIT);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Refreshing the weather asks again.
    await getForecast(place, FORECAST_DAYS, FAHRENHEIT);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('asks in the saved language when the address names none', async () => {
    window.history.replaceState(null, '', '/search/702550');
    save(LANGUAGE_STORAGE_KEY, { language: 'ru' });
    const fetchMock = mockWeather();
    await startFirstLoad();
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('language=ru');
  });

  it('asks for the city of the time zone on Home, in the units of a first visit', async () => {
    const fetchMock = mockWeather();
    await startFirstLoad();
    const city = cityOfTimeZone(TIME_ZONE);
    if (!city) throw new Error('The time zone has no city');
    await getForecast(city, FORECAST_DAYS, useUnitsStore.getInitialState());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('asks for the first favorite city on Home', async () => {
    save(PLACES_STORAGE_KEY, { favorites: [lvivResult, kyivResult] });
    const fetchMock = mockWeather();
    await startFirstLoad();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(`latitude=${lvivResult.latitude}`);
  });

  it.each([
    ['the location is allowed', () => setPermission('granted')],
    [
      'the location was allowed before',
      () => localStorage.setItem(LOCATION_ALLOWED_STORAGE_KEY, 'true')
    ],
    ['a forecast is saved', () => localStorage.setItem(QUERY_CACHE_STORAGE_KEY, '{}')],
    ['another page is open', () => window.history.replaceState(null, '', '/news')],
    ['the storage is damaged', () => localStorage.setItem(PLACES_STORAGE_KEY, '{')]
  ])('sends nothing when %s', async (_name, prepare) => {
    prepare();
    const fetchMock = mockWeather();
    await startFirstLoad();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('leaves an unknown city to the app, with a single request', async () => {
    window.history.replaceState(null, '', '/search/1');
    const fetchMock = mockFetch({
      'geocoding-api.open-meteo.com/v1/get': () => jsonResponse({ error: true }, 400)
    });
    await startFirstLoad();
    await expect(getPlaceById(1, 'en')).rejects.toMatchObject({ status: 400 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('stays quiet without a connection', async () => {
    window.history.replaceState(null, '', '/search/702550');
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(startFirstLoad()).resolves.toBeUndefined();
  });

  it('forgets an answer nobody picked up', async () => {
    vi.useFakeTimers();
    try {
      save(PLACES_STORAGE_KEY, { favorites: [lvivResult] });
      mockWeather();
      await startFirstLoad();
      expect(firstRequests.size).toBe(1);
      vi.advanceTimersByTime(30_000);
      expect(firstRequests.size).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
