import { chooseSetting, expect, test } from './mocks';
import { kyivResult } from '../src/test/fixtures';

test.describe('in a Russian browser', () => {
  test.use({ locale: 'ru-RU' });

  test('the app starts in Russian and asks for Russian city names', async ({ page }) => {
    await page.route('https://geocoding-api.open-meteo.com/v1/get?**', route => {
      expect(new URL(route.request().url()).searchParams.get('language')).toBe('ru');
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ ...kyivResult, name: 'Киев', country: 'Украина' })
      });
    });

    await page.goto('/search/703448');

    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.getByRole('heading', { name: 'Погода: Киев', level: 1 })).toBeAttached();
    await expect(page.getByRole('heading', { name: '7 дней' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Настройки: °C · RU/ })).toBeVisible();
  });
});

test('a picked language survives a reload', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('heading', { name: 'About the app', level: 1 })).toBeVisible();

  await chooseSetting(page, /Settings/, 'Русский');
  await expect(page.getByRole('heading', { name: 'О проекте', level: 1 })).toBeVisible();
  await expect(page).toHaveTitle('О проекте · Skyhood');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'О проекте', level: 1 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');

  await chooseSetting(page, /Настройки/, 'English');
  await expect(page.getByRole('heading', { name: 'About the app', level: 1 })).toBeVisible();
});

test('saved cities follow the language, also without their pages', async ({ page }) => {
  await page.route('https://geocoding-api.open-meteo.com/v1/get?**', route => {
    const isRussian = route.request().url().includes('language=ru');
    return route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(isRussian ? { ...kyivResult, name: 'Киев' } : kyivResult)
    });
  });
  await page.goto('/search/703448');
  await page.getByRole('button', { name: 'Favorite', exact: true }).click();
  await page.goto('/');
  const favorites = page.getByRole('navigation', { name: /Favorite cities|Избранные города/ });
  await expect(favorites).toContainText('Kyiv');
  await chooseSetting(page, /Settings/, 'Русский');
  await expect(favorites).toContainText('Киев');

  // From now on the names need no requests.
  await page.route('https://geocoding-api.open-meteo.com/**', route => route.abort());
  await page.reload();
  await expect(favorites).toContainText('Киев');
  await chooseSetting(page, /Настройки/, 'English');
  await expect(favorites).toContainText('Kyiv');
});

test.describe('a secondary page in a Russian browser', () => {
  test.use({ locale: 'ru-RU' });

  test('never shows English while its texts load', async ({ page }) => {
    let release = (): void => {};
    const released = new Promise<void>(resolve => {
      release = resolve;
    });
    await page.route(/ru\.pages-.*\.js/, async route => {
      await released;
      await route.continue();
    });

    const pageChunk = page.waitForResponse(/PrivacyPage-.*\.js/);
    const textsChunk = page.waitForRequest(/ru\.pages-.*\.js/);
    await page.goto('/privacy', { waitUntil: 'commit' });
    await Promise.all([pageChunk, textsChunk]);
    await expect(page.getByRole('navigation', { name: 'Основная навигация' })).toContainText(
      'О проекте'
    );
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0);

    release();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Конфиденциальность');
  });
});

test('the address follows the language, and the page stays', async ({ page }) => {
  await page.goto('/search/703448');
  await chooseSetting(page, /Settings/, 'Українська');
  await expect(page).toHaveURL('/uk/search/703448');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/uk\/search\/703448$/
  );

  const nav = page.getByRole('banner').getByRole('navigation');
  await nav.getByRole('link', { name: 'Новини' }).click();
  await expect(page).toHaveURL('/uk/news');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Новини світу');
  await expect(nav.getByRole('link', { name: 'Новини' })).toHaveAttribute('aria-current', 'page');

  await page.goBack();
  await expect(page).toHaveURL('/uk/search/703448');
  await chooseSetting(page, /Налаштування/, 'English');
  await expect(page).toHaveURL('/search/703448');
});

test('an unknown address with a language shows the 404 page in it', async ({ page }) => {
  await page.goto('/ru/no-such-page');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Страница не найдена');
  await expect(page.locator('link[hreflang]')).toHaveCount(0);
});

test('switching the language on a secondary page translates its texts', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy');
  await chooseSetting(page, /Settings/, 'Русский');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Конфиденциальность');
  await expect(page).toHaveTitle('Конфиденциальность · Skyhood');
});

test.describe('in a Ukrainian browser', () => {
  test.use({ locale: 'uk-UA' });

  test('the app starts in Ukrainian and asks for Ukrainian city names', async ({ page }) => {
    await page.route('https://geocoding-api.open-meteo.com/v1/get?**', route => {
      expect(new URL(route.request().url()).searchParams.get('language')).toBe('uk');
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          ...kyivResult,
          name: 'Київ',
          admin1: 'Місто Київ',
          country: 'Україна'
        })
      });
    });

    await page.goto('/search/703448');

    await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
    await expect(page.getByRole('heading', { name: 'Погода: Київ', level: 1 })).toBeAttached();
    await expect(page.getByText('Місто Київ')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Налаштування: °C · UA/ })).toBeVisible();

    await page.goto('/privacy');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Конфіденційність');
  });
});
