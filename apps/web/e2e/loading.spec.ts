import { chooseSetting, expect, test } from './mocks';

test('a page whose code failed to load opens with "Try again"', async ({ page }) => {
  await page.route('**/assets/PrivacyPage-*.js', route => route.abort());
  await page.goto('/about');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('alert')).toContainText('This page could not be loaded');

  await page.unroute('**/assets/PrivacyPage-*.js');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy');
});

test('leaving the page and coming back tries again too', async ({ page }) => {
  await page.route('**/assets/PrivacyPage-*.js', route => route.abort());
  await page.goto('/about');
  const footer = page.getByRole('contentinfo');
  await footer.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('alert')).toBeVisible();

  await page.unroute('**/assets/PrivacyPage-*.js');
  await page.getByRole('banner').getByRole('link', { name: 'About' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About the app');
  await footer.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy');
});

test('a second failure reloads the page, once per click', async ({ page }) => {
  await page.route('**/assets/PrivacyPage-*.js', route => route.abort());
  await page.goto('/privacy');
  const retry = page.getByRole('button', { name: 'Try again' });
  await retry.click();
  await expect(retry).toBeVisible();

  const reloaded = page.waitForEvent('load');
  await page.unroute('**/assets/PrivacyPage-*.js');
  await retry.click();
  await reloaded;
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy');
});

test('the weather screen tries again as well', async ({ page }) => {
  await page.route('**/assets/LoadedWeather-*.js', route => route.abort());
  await page.goto('/search/703448');
  await expect(page.getByRole('alert')).toContainText('This page could not be loaded');

  await page.unroute('**/assets/LoadedWeather-*.js');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('current-temp')).toBeVisible();
});

test.describe('in a Ukrainian browser', () => {
  test.use({ locale: 'uk-UA' });

  test('a language that failed to load can be picked again', async ({ page }) => {
    await page.route(/\/assets\/uk-[^/]*\.js/, route => route.abort());
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('About the app');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.unroute(/\/assets\/uk-[^/]*\.js/);
    await chooseSetting(page, /Settings/, 'Українська');
    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  });
});
