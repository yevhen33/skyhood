import { chooseSetting, expect, test } from './mocks';

test('a shared link opens in the language of the sender, and a choice stays', async ({ page }) => {
  await page.goto('/ru');
  await chooseSetting(page, /Настройки/, 'English');
  await expect(page).toHaveURL('/');

  await page.goto('/uk');
  await expect(page).toHaveURL('/uk');
  await expect(page.getByRole('link', { name: 'Новини' }).first()).toBeVisible();

  await page.goto('/');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'News' }).first()).toBeVisible();
});

test('someone without a choice keeps the language they came with', async ({ page }) => {
  await page.goto('/uk/about');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Про проєкт');
  // As the installed app starts, or Google returns after signing in.
  await page.goto('/');
  await expect(page).toHaveURL('/uk');
});

test('an address with a double slash shows the 404 page', async ({ page, baseURL }) => {
  await page.goto(`${baseURL}//nope?lang=en`);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('a link to a city from before the languages had addresses still works', async ({ page }) => {
  await page.goto('/search/703448?lang=uk');
  await expect(page).toHaveURL('/uk/search/703448');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.getByRole('heading', { name: 'Погода: Kyiv', level: 1 })).toBeAttached();
});

for (const [width, size] of [
  [320, 44],
  [1280, 40]
] as const) {
  test(`the share button is round at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/search/703448');
    const box = await page.getByRole('button', { name: 'Share' }).boundingBox();
    expect(box).toMatchObject({ width: size, height: size });
  });
}
