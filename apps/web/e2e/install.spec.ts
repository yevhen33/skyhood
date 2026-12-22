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

test.describe('on an iPhone', () => {
  test.use({
    viewport: { width: 320, height: 568 },
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1'
  });

  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`the steps come into view in the settings (motion: ${reducedMotion})`, async ({
      page
    }) => {
      await page.emulateMedia({ reducedMotion });
      await page.goto('/');
      await page.getByRole('button', { name: /^Settings/ }).click();
      await page.getByRole('button', { name: 'Install the app' }).click();
      for (const step of await page.getByRole('dialog').getByRole('listitem').all()) {
        await expect(step).toBeInViewport({ ratio: 1 });
      }
      await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(3);
      // The way out stays in sight at the end of the settings.
      await expect(page.getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 });
    });
  }

  test('the steps end above the tab bar of the account pages in landscape', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await page.getByRole('button', { name: /^Settings/ }).click();
    await page.getByRole('button', { name: 'Install the app' }).click();
    const lastStep = page.getByRole('listitem').filter({ hasText: 'Tap Add' });
    const tabBarHeight = 56;
    await expect
      .poll(async () => {
        const box = await lastStep.boundingBox();
        return box ? box.y + box.height : Infinity;
      })
      .toBeLessThanOrEqual(390 - tabBarHeight);
  });
});
