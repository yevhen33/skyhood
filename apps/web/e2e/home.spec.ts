import { expect, LVIV_COORDS, test } from './mocks';

test.describe('Home', () => {
  test.describe('with location access', () => {
    test.use({ geolocation: LVIV_COORDS, permissions: ['geolocation'] });

    test('shows the weather where the user is', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('heading', { name: 'Lviv', level: 2 })).toBeVisible();
      await expect(page.getByText('Location access was denied')).toHaveCount(0);
      await expect(page.getByTestId('current-temp')).toContainText('-2°');
      await expect(page.getByRole('region', { name: 'Air', exact: true })).toContainText('Fair');
    });
  });

  test('falls back to Kyiv and explains why when location is denied', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText(/Showing weather for Kyiv/)).toBeVisible();
    // The reason is shown in the notice and announced once.
    await expect(
      page.getByRole('status').filter({ hasText: /Location access was denied/ })
    ).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Kyiv', level: 2 })).toBeVisible();
  });
});
