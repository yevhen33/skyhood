// What the service worker keeps besides the app itself. Used by vite.config.ts (Node), kept here
// to be unit-tested. Workbox writes these rules into sw.js as text, so a `urlPattern` function
// can't use anything from outside itself.
import type { RuntimeCaching } from 'workbox-build';

const DAY_SECONDS = 24 * 60 * 60;

export const runtimeCaching: RuntimeCaching[] = [
  {
    // Too many to precache: each is kept once it was shown.
    urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/sky/'),
    handler: 'StaleWhileRevalidate',
    options: { cacheName: 'sky', cacheableResponse: { statuses: [200] } }
  },
  // NetworkFirst, not StaleWhileRevalidate: a "Refresh" must never be answered from cache while
  // online. The cache is only the offline fallback.
  {
    urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname === '/api/news',
    handler: 'NetworkFirst',
    options: {
      cacheName: 'news',
      networkTimeoutSeconds: 8,
      cacheableResponse: { statuses: [200] },
      expiration: { maxEntries: 1, maxAgeSeconds: DAY_SECONDS }
    }
  },
  {
    urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname === '/api/space-weather',
    handler: 'NetworkFirst',
    options: {
      cacheName: 'space-weather',
      networkTimeoutSeconds: 8,
      cacheableResponse: { statuses: [200] },
      expiration: { maxEntries: 1, maxAgeSeconds: DAY_SECONDS }
    }
  },
  {
    // The same weather through our own server, where Open-Meteo is out of reach.
    urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname === '/api/city-preview',
    handler: 'NetworkFirst',
    options: {
      cacheName: 'city-weather',
      networkTimeoutSeconds: 8,
      cacheableResponse: { statuses: [200] },
      expiration: { maxEntries: 20, maxAgeSeconds: DAY_SECONDS }
    }
  },
  {
    // Forecasts, air quality and cities by id. Not the city search: what people type isn't kept.
    urlPattern:
      /^https:\/\/(?:(?:api|air-quality-api)\.open-meteo\.com\/|geocoding-api\.open-meteo\.com\/v1\/get\?)/,
    handler: 'NetworkFirst',
    options: {
      cacheName: 'weather-api',
      networkTimeoutSeconds: 8,
      cacheableResponse: { statuses: [200] },
      expiration: { maxEntries: 60, maxAgeSeconds: DAY_SECONDS }
    }
  }
];
