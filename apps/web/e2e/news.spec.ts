import { chooseSetting, expect, test } from './mocks';

test('the news can be filtered, and the filter survives a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'News', exact: true }).first().click();
  await expect(page).toHaveTitle('World news: earthquakes, storms, wildfires · Skyhood');
  const events = page.getByRole('region', { name: 'Events' }).getByRole('listitem');
  await expect(page.getByText('Earthquake, magnitude 6.5')).toBeVisible();

  await page.getByRole('link', { name: 'Storms' }).click();
  await expect(page).toHaveURL(/\/news\?type=storm$/);
  await expect(page.getByText('Tropical cyclone Bertrand')).toBeVisible();
  await expect(page.getByText('Earthquake, magnitude 6.5')).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Tropical cyclone Bertrand')).toBeVisible();
  // Six filters and one storm.
  await expect(events).toHaveCount(7);

  await chooseSetting(page, /Settings/, 'Українська');
  await expect(page.getByText('Тропічний циклон Bertrand')).toBeVisible();
});

test('the last news opens offline and says how old it is', async ({ page }) => {
  await page.goto('/news');
  await expect(page.getByText('Updated 10 min ago')).toBeVisible();
  // Saved once a second at most.
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('skyhood:query-cache') ?? ''))
    .toContain('Bertrand');

  await page.route('**/api/news', route => route.abort());
  await page.reload();
  await expect(page.getByText('Tropical cyclone Bertrand')).toBeVisible();
  await expect(page.getByText('Updated 10 min ago')).toBeVisible();
});

test.describe('near the user', () => {
  // Close to the volcano of the fixtures.
  const manado = { latitude: 2.5, longitude: 126 };
  test.use({ geolocation: manado, permissions: ['geolocation'] });

  test('the home page shows a nearby event and leads to the others', async ({ page }) => {
    const newsUrls: string[] = [];
    page.on('request', request => {
      if (request.url().includes('/api/news')) newsUrls.push(request.url());
    });
    await page.goto('/');
    const card = page.getByRole('region', { name: 'Near here' });
    await expect(card).toContainText('Eruption: Karangtang');
    await card.getByRole('link', { name: 'All nearby events' }).click();

    await expect(page).toHaveURL(/\/news\?near=me$/);
    await expect(page.getByText(/73 km away/)).toBeVisible();
    await expect(page.getByText('Earthquake, magnitude 6.5')).toHaveCount(0);
    await page.getByRole('combobox', { name: 'Where' }).selectOption('Worldwide');
    await expect(page.getByText('Earthquake, magnitude 6.5')).toBeVisible();
    // The location stays in the browser.
    expect(newsUrls.map(url => new URL(url).search)).toEqual(newsUrls.map(() => ''));
  });
});
