import { expect, test } from './mocks';

test('people who came back are offered the installation once', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('skyhood:install', 'another day'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Kyiv', level: 2 })).toBeVisible();
  // Headless Chromium never sends the event itself.
  const browserOffers = () =>
    page.evaluate(() => {
      window.dispatchEvent(
        Object.assign(new Event('beforeinstallprompt'), { prompt: () => Promise.resolve() })
      );
    });
  await browserOffers();
  const offer = page.getByText('Install Skyhood');
  await expect(offer).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(offer).toHaveCount(0);

  await page.getByRole('button', { name: /^Settings/ }).click();
  await expect(page.getByRole('button', { name: 'Install the app' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('skyhood:install'))).toBe('offered');
});
