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

  test('shows the weather of the time zone at once, without asking for the location', async ({
    page
  }) => {
    await page.goto('/');
    // The time zone of the tests is Europe/Kyiv.
    await expect(page.getByRole('heading', { name: 'Kyiv', level: 2 })).toBeVisible();
    await expect(page.getByText('Kyiv: chosen by your time zone')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Find my location' })).toBeVisible();
    await expect(page.getByText('Location access was denied')).toHaveCount(0);
  });

  test('explains a refusal, and finds the city by itself once access is allowed', async ({
    page,
    context
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Kyiv', level: 2 })).toBeVisible();
    await page.getByRole('button', { name: 'Find my location' }).click();
    // The reason is shown in the notice and announced once.
    await expect(
      page.getByRole('status').filter({ hasText: /Location access was denied/ })
    ).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Kyiv', level: 2 })).toBeVisible();
    await page.getByRole('button', { name: 'How to turn it on' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: 'reload the page' })).toBeVisible();

    // What the browser's settings do.
    await context.setGeolocation(LVIV_COORDS);
    await context.grantPermissions(['geolocation']);
    await expect(page.getByRole('heading', { name: 'Lviv', level: 2 })).toBeVisible();
    await expect(page.getByText('Location access was denied')).toHaveCount(0);
  });
});
