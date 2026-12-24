import { defineConfig, devices } from '@playwright/test';

// Not the port of `npm run dev`: the tests must never run against the development code.
const PORT = 8018;
const isCI = Boolean(process.env.CI);

/**
 * E2E smoke tests against the production build (`vite preview`), with every external API
 * mocked in e2e/mocks.ts so runs are stable and offline-safe.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Requests made by a service worker bypass page.route(), which would defeat the mocks.
    serviceWorkers: 'block',
    // en-IE: English text, metric units (°C, km/h) and a fixed zone for stable assertions.
    locale: 'en-IE',
    timezoneId: 'Europe/Kyiv',
    trace: 'retain-on-failure'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // An old preview could serve another build: a busy port stops the tests with a message.
    reuseExistingServer: false,
    timeout: 30_000
  }
});
