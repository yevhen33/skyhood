import { expect, test } from './mocks';

test('search by keyboard, open the city, then reload the deep link', async ({ page }) => {
  await page.goto('/search');
  const search = page.getByRole('combobox');
  await search.fill('Ky');
  await expect(page.getByRole('option', { name: /Kyiv/ })).toBeVisible();

  await search.press('ArrowDown');
  await search.press('Enter');

  await expect(page).toHaveURL(/\/search\/703448$/);
  await expect(page.getByRole('heading', { name: 'Weather in Kyiv', level: 1 })).toBeVisible();
  await expect(page).toHaveTitle('Kyiv weather: tomorrow and 14-day forecast · Skyhood');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /^Weather in Kyiv, Ukraine now, tomorrow/
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/search\/703448$/);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Weather in Kyiv', level: 1 })).toBeVisible();
});

test('search from the header, then change favorites and undo', async ({ page }) => {
  await page.goto('/search/703448');
  await page.getByRole('button', { name: 'Favorite' }).click();
  await expect(page.getByRole('navigation', { name: 'Favorite cities' })).toContainText('Kyiv');

  const search = page.getByRole('combobox');
  await search.click();
  const favorites = page.getByRole('region', { name: 'Favorite cities' });
  await expect(favorites.getByRole('link', { name: /Kyiv/ })).toContainText('1°');

  // Everything in the panel can be reached with the keyboard, and Escape returns to the field.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'My location' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(favorites).toHaveCount(0);
  await expect(search).toBeFocused();

  await search.click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Remove Kyiv from favorites' }).click();
  await expect(page.getByText('Kyiv removed from favorites')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Favorite' })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
});

test('days open in place with the keyboard', async ({ page }) => {
  await page.goto('/search/703448');
  const day = page.getByTestId('daily-item').nth(1);
  await day.getByRole('button').press('Enter');
  await expect(day.getByText('Humidity')).toBeVisible();
  await day.getByRole('button').first().press('Enter');
  await expect(day.getByText('Humidity')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show 14 days' }).click();
  await expect(page.getByTestId('daily-item')).toHaveCount(14);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('a day opens as a sheet over the sky screen', async ({ page }) => {
    await page.goto('/search/703448');
    // The picture is there, and nothing is wider than the screen.
    await expect
      .poll(() =>
        page.locator('[data-sky] img').evaluate((img: HTMLImageElement) => img.naturalWidth)
      )
      .toBe(640);
    const row = page.getByTestId('daily-item').nth(1).getByRole('button');
    await row.click();
    const sheet = page.getByRole('dialog', { name: 'Wednesday, December 16' });
    await expect(sheet.getByText('Humidity')).toBeVisible();
    expect(await sheet.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(row).toBeFocused();
  });

  test('search takes the whole screen and Cancel goes back', async ({ page }) => {
    await page.goto('/about');
    await page.getByRole('link', { name: 'Search' }).click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByRole('combobox')).toBeFocused();
    await expect(page.getByRole('banner')).toBeHidden();

    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page).toHaveURL(/\/about$/);
  });

  test('settings open as a sheet and the focus comes back', async ({ page }) => {
    await page.goto('/about');
    const button = page.getByRole('button', { name: 'Settings' });
    await button.click();
    const sheet = page.getByRole('dialog', { name: 'Settings' });
    await sheet.getByRole('radio', { name: 'Dark' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(button).toBeFocused();
  });
});

test('an unknown city id shows a not-found state', async ({ page }) => {
  await page.goto('/search/999');
  await expect(page.getByText(/couldn.t find|not found/i).first()).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('a city has a way back to where it was opened from', async ({ page }) => {
    await page.goto('/about');
    await page.goto('/search/703448');
    const back = page.getByRole('banner').getByRole('link', { name: 'Back' });
    // Then it is among the recent cities.
    await expect(page.getByRole('heading', { level: 1, name: /Kyiv/ })).toBeVisible();
    // Opened from outside: to the search.
    await back.click();
    await expect(page).toHaveURL(/\/search$/);
    // The footer has a link to it too, hidden during a search.
    const recent = page.getByRole('region', { name: 'Recently viewed' });
    await recent.getByRole('link', { name: /Kyiv/ }).click();
    await expect(page).toHaveURL(/\/search\/703448$/);
    await back.click();
    await expect(page).toHaveURL(/\/search$/);
  });
});
