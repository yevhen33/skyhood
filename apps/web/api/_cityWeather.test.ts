import { LISTED_CITIES } from '../src/config/cities';
import { cityOfTimeZone, timeZoneCityIds } from '../src/lib/timeZoneCities';
import { cityAirQualityPath, cityForecastPath } from '../src/lib/weatherUrls';
import { GET } from './city-preview';

const LVIV = 702550;
const METRIC = { temperature: 'celsius', windSpeed: 'ms', precipitation: 'mm' };
const ask = (path: string) => GET(new Request(`https://skyhood.app${path}`));

const mockSources = (weather: () => Response) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(input =>
      Promise.resolve(
        String(input).includes('geocoding-api')
          ? Response.json({ id: LVIV, name: 'Lviv', latitude: 49.83826, longitude: 24.02324 })
          : weather()
      )
    );

afterEach(() => vi.restoreAllMocks());

it('passes on the forecast of a listed city, cached by the CDN', async () => {
  const fetchMock = mockSources(() => Response.json({ timezone: 'Europe/Kyiv' }));
  const response = await ask(
    cityForecastPath(LVIV, { temperature: 'fahrenheit', windSpeed: 'mph', precipitation: 'inch' })
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ timezone: 'Europe/Kyiv' });
  expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=900');

  const { origin, searchParams } = new URL(String(fetchMock.mock.calls[1]?.[0]));
  expect(origin).toBe('https://api.open-meteo.com');
  expect(Object.fromEntries(searchParams)).toMatchObject({
    latitude: '49.83826',
    longitude: '24.02324',
    forecast_days: '14',
    temperature_unit: 'fahrenheit',
    wind_speed_unit: 'mph',
    precipitation_unit: 'inch'
  });
});

it('passes on the air quality', async () => {
  const fetchMock = mockSources(() => Response.json({ current: {} }));
  expect((await ask(cityAirQualityPath(LVIV))).status).toBe(200);
  expect(String(fetchMock.mock.calls[1]?.[0])).toMatch(/^https:\/\/air-quality-api\.open-meteo/);
});

it.each([
  ['a city that is not listed', cityForecastPath(1, METRIC)],
  ['a missing city', '/api/city-preview?data=air-quality'],
  ['an unknown unit', cityForecastPath(LVIV, { ...METRIC, windSpeed: 'knots' })],
  ['a parameter too many', `${cityAirQualityPath(LVIV)}&x=1`],
  ['another order', `/api/city-preview?data=air-quality&id=${LVIV}`],
  ['another spelling of the id', `/api/city-preview?id=0${LVIV}&data=air-quality`],
  ['coordinates', '/api/city-preview?latitude=49.8&longitude=24&data=air-quality']
])('refuses %s without asking anyone', async (_case, path) => {
  const fetchMock = mockSources(() => Response.json({}));
  expect((await ask(path)).status).toBe(404);
  expect(fetchMock).not.toHaveBeenCalled();
});

it('does not let browsers keep a failure', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mockSources(() => new Response(null, { status: 503 }));
  const response = await ask(cityAirQualityPath(LVIV));
  expect(response.status).toBe(502);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
});

it('knows every city of the sitemap and of the time zones', async () => {
  const ids = timeZoneCityIds();
  expect(ids.every(id => Number.isInteger(id) && id > 0)).toBe(true);
  expect(ids).toContain(cityOfTimeZone('America/Los_Angeles')?.id);
  mockSources(() => Response.json({}));
  for (const id of [LISTED_CITIES[0]?.[0] ?? 0, ids.at(-1) ?? 0]) {
    expect((await ask(cityAirQualityPath(id))).status).toBe(200);
  }
});
