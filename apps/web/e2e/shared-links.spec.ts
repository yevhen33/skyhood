import { expect, test } from './mocks';

test('a shared link opens in the language of the sender, only this time', async ({ page }) => {
  await page.goto('/uk');
  await expect(page).toHaveURL('/uk');
  await expect(page.getByRole('link', { name: 'Новини' }).first()).toBeVisible();

  await page.goto('/');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'News' }).first()).toBeVisible();
});

test('a link to a city from before the languages had addresses still works', async ({ page }) => {
  await page.goto('/search/703448?lang=uk');
  await expect(page).toHaveURL('/uk/search/703448');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.getByRole('heading', { name: 'Погода: Kyiv', level: 1 })).toBeAttached();
});

for (const width of [320, 1280]) {
  test(`the share button is round at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/search/703448');
    const box = await page.getByRole('button', { name: 'Share' }).boundingBox();
    expect(box).toMatchObject({ width: 44, height: 44 });
  });
}
