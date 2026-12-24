import { expect, test } from './mocks';

// On a phone the map is below the first screen.
test.use({ viewport: { width: 390, height: 800 } });

test('the precipitation map loads on scrolling to it and opens on the whole screen', async ({
  page
}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (/content security policy/i.test(message.text())) errors.push(message.text());
  });
  let requests = 0;
  page.on('request', request => {
    if (/maplibre|openfreemap/.test(request.url())) requests++;
  });

  await page.goto('/search/703448');
  await expect(page.getByTestId('daily-item')).toHaveCount(7);
  expect(requests).toBe(0);

  const tile = page.waitForRequest(/\/api\/rain-tile\?run=[\dT-]+&hour=[\dT-]+&x=4&y=2$/);
  await page.getByRole('heading', { name: 'Precipitation map' }).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 400);
  const open = page.getByRole('button', { name: /Open the precipitation map/ });
  await tile;
  await open.click();

  const dialog = page.getByRole('dialog', { name: 'Precipitation map: Kyiv' });
  const slider = dialog.getByRole('slider', { name: 'Hour' });
  await slider.focus();
  await page.keyboard.press('End');
  await expect(slider).toHaveValue('24');
  await expect(dialog.getByText('Forecast, not a radar')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  expect(errors).toEqual([]);
});
