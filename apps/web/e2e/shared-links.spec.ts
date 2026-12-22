import { expect, test } from './mocks';

test('a shared link to the home page opens it in the language of the reader', async ({ page }) => {
  await page.goto('/uk');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'News' }).first()).toBeVisible();
});

test('a shared link to a city opens the city', async ({ page }) => {
  await page.goto('/search/703448?lang=uk');
  await expect(page.getByRole('heading', { name: 'Kyiv', level: 1 })).toBeVisible();
});
