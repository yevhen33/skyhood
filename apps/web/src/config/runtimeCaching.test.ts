import { GEOCODING_GET_URL, GEOCODING_SEARCH_URL, REVERSE_GEOCODE_URL } from '../api/openMeteo';
import { AIR_QUALITY_URL, FORECAST_URL } from '../lib/weatherUrls';
import { runtimeCaching } from './runtimeCaching';

const ORIGIN = 'https://weather.example';

type Matcher = (options: { url: URL; sameOrigin: boolean }) => boolean;

/** The cache a request goes to, with the patterns as they are in sw.js: only their source text. */
function cacheFor(address: string): string | undefined {
  const url = new URL(address, ORIGIN);
  return (
    runtimeCaching.find(({ urlPattern }) => {
      if (urlPattern instanceof RegExp) return urlPattern.test(url.href);
      const matches = new Function(`return (${String(urlPattern)})`)() as Matcher;
      return matches({ url, sameOrigin: url.origin === ORIGIN });
    })?.options?.cacheName ?? undefined
  );
}

describe('what the service worker keeps', () => {
  it.each([
    [`${FORECAST_URL}?latitude=50.45`, 'weather-api'],
    [`${AIR_QUALITY_URL}?latitude=50.45`, 'weather-api'],
    [`${GEOCODING_GET_URL}?id=703448`, 'weather-api'],
    ['/api/city-preview?id=703448&data=air-quality', 'city-weather'],
    ['/api/news', 'news'],
    ['/sky/clouds-night-tall.webp', 'sky']
  ])('%s', (address, cacheName) => {
    expect(cacheFor(address)).toBe(cacheName);
  });

  it.each([
    ['what people type into the search', `${GEOCODING_SEARCH_URL}?name=Kyiv`],
    ['the name of the current location', `${REVERSE_GEOCODE_URL}?latitude=50.45`],
    ['the contact form', '/api/contact'],
    ['other sites', 'https://evil.example/https://api.open-meteo.com/v1/forecast']
  ])('not %s', (_, address) => {
    expect(cacheFor(address)).toBeUndefined();
  });
});
