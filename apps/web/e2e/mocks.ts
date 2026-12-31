import { expect, test as base, type Page } from '@playwright/test';
import {
  FIXTURE_NOW,
  kyivResult,
  lvivResult,
  makeAirQualityResponse,
  makeArchiveResponse,
  makeForecastResponse,
  makeNewsResponse,
  makeRainMapResponse,
  makeSpaceWeatherResponse
} from '../src/test/fixtures';

export const LVIV_COORDS = { latitude: 49.84, longitude: 24.03 };

const json = (body: unknown) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body)
});

/**
 * Answers every external API call with fixtures. Anything else leaving localhost is blocked
 * and returned, so the test can assert that nothing unexpected was called.
 */
async function mockApis(page: Page): Promise<string[]> {
  const unexpected: string[] = [];
  // Registered first, so it has the lowest priority (Playwright matches the newest route first).
  await page.route(/^https?:\/\/(?!localhost)/, route => {
    unexpected.push(route.request().url());
    return route.abort('blockedbyclient');
  });

  await page.route('https://api.open-meteo.com/v1/forecast?**', route => {
    const params = new URL(route.request().url()).searchParams;
    // Temperatures of saved cities: one request for all of them.
    const cities = (params.get('latitude') ?? '').split(',');
    if (!params.has('daily')) {
      return route.fulfill(
        json(cities.map((_, index) => ({ current: { temperature_2m: index + 1 } })))
      );
    }
    const days = Number(params.get('forecast_days') ?? 7);
    return route.fulfill(json(makeForecastResponse(days)));
  });
  await page.route('https://air-quality-api.open-meteo.com/v1/air-quality?**', route =>
    route.fulfill(json(makeAirQualityResponse({ birch_pollen: 25 })))
  );
  // The fixture's high is 0.4 °C: warmer than usual.
  await page.route('https://archive-api.open-meteo.com/v1/archive?**', route =>
    route.fulfill(json(makeArchiveResponse(-5)))
  );
  await page.route('https://geocoding-api.open-meteo.com/v1/search?**', route =>
    route.fulfill(json({ results: [kyivResult, lvivResult] }))
  );
  await page.route('https://geocoding-api.open-meteo.com/v1/get?**', route => {
    const id = Number(new URL(route.request().url()).searchParams.get('id'));
    const result = [kyivResult, lvivResult].find(place => place.id === id);
    return result
      ? route.fulfill(json(result))
      : route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":true}' });
  });
  await page.route('https://api.bigdatacloud.net/**', route =>
    route.fulfill(
      json({
        city: 'Lviv',
        locality: 'Lviv',
        principalSubdivision: 'Lviv Oblast',
        countryName: 'Ukraine'
      })
    )
  );

  // `vite preview` doesn't run functions.
  await page.route('**/api/contact', route => route.fulfill(json({ ok: true })));
  await page.route('**/api/news', route => route.fulfill(json(makeNewsResponse())));
  await page.route('**/api/space-weather', route =>
    route.fulfill(json(makeSpaceWeatherResponse()))
  );

  // Only a build with a Supabase project asks for it: .env.local has one, CI doesn't.
  await page.route('**/rest/v1/rpc/forum_week', route =>
    route.fulfill(json([{ id: 'week', title: 'Unbreakable'.repeat(10), replies: 3 }]))
  );

  await page.route('**/api/rain-map', route => route.fulfill(json(makeRainMapResponse())));
  await page.route('**/api/rain-tile?**', route =>
    route.fulfill({ status: 200, contentType: 'image/png', path: 'public/pwa-64x64.png' })
  );
  // An empty base map: a style without countries still draws the rain.
  await page.route('https://tiles.openfreemap.org/**', route =>
    route.request().url().endsWith('/planet')
      ? route.fulfill(
          json({
            tilejson: '3.0.0',
            tiles: ['https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf'],
            maxzoom: 14
          })
        )
      : route.fulfill({ status: 200, contentType: 'application/x-protobuf', body: '' })
  );

  return unexpected;
}

/** `test` with all external APIs mocked for every page. */
export const test = base.extend<{ mockedApis: undefined }>({
  mockedApis: [
    async ({ page }, use) => {
      // The fixtures are dated; "Today" and the hourly strip are computed from the clock.
      await page.clock.setFixedTime(FIXTURE_NOW);
      const unexpected = await mockApis(page);
      await use(undefined);
      expect(unexpected, 'external requests without a mock').toEqual([]);
    },
    { auto: true }
  ]
});

export { expect };

/** Picks an option in the settings of the header. */
export async function chooseSetting(page: Page, button: RegExp, option: string): Promise<void> {
  await page.getByRole('button', { name: button }).click();
  await page.getByRole('radio', { name: option, exact: true }).click();
  await page.keyboard.press('Escape');
}
