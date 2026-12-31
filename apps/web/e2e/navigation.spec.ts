import { expect, test } from './mocks';

test.use({ viewport: { width: 375, height: 700 } });

test('a new page starts at the top, with the header in view', async ({ page }) => {
  await page.goto('/privacy');
  // Instant, unlike a wheel scroll, which would still be animating after the click.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

  // On phones About is in the footer, at the bottom of the scrolled page.
  await page.getByRole('contentinfo').getByRole('link', { name: 'About', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'About the app' })).toBeVisible();

  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole('banner')).toBeInViewport();
  await expect(page.getByRole('main')).toBeFocused();
});

test('phones have the main sections at the bottom', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('banner').getByRole('navigation')).toHaveCount(0);
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav).toBeInViewport({ ratio: 1 });

  await nav.getByRole('link', { name: 'News' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'World news' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'News' })).toHaveAttribute('aria-current', 'page');

  // It doesn't cover the end of the page, except for its own border.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const end = await page.getByRole('contentinfo').boundingBox();
  const bar = await nav.boundingBox();
  expect((end?.y ?? 0) + (end?.height ?? 0)).toBeLessThanOrEqual((bar?.y ?? 0) + 1);
});

test('the bar at the bottom hides neither the focus nor the start of a list', async ({ page }) => {
  await page.goto('/privacy');
  const bar = page.getByRole('navigation', { name: 'Main' });
  const top = (await bar.boundingBox())?.y ?? 0;
  const links = page.getByRole('contentinfo').getByRole('link');
  await links.first().focus();
  for (let index = 0; index < 8; index++) {
    await page.keyboard.press('Tab');
    const box = await page.locator(':focus').boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(top);
  }

  await page.goto('/news?near=me');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await bar.getByRole('link', { name: 'News' }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('the bar at the bottom makes way for the keyboard, every time it opens', async ({ page }) => {
  // The test browser makes the screen as small as the window; a phone doesn't.
  const size = page.viewportSize() ?? { width: 390, height: 844 };
  await page.addInitScript(({ width, height }) => {
    Object.defineProperty(window, 'screen', { value: { width, height } });
  }, size);
  await page.goto('/about');
  const bar = page.locator('[data-tab-bar]');
  await expect(bar).toBeVisible();
  // The forms are folded.
  await page.evaluate(() => {
    const field = document.createElement('textarea');
    document.querySelector('main')?.prepend(field);
    field.focus();
  });
  await expect(bar).toBeHidden();
  await page.setViewportSize({ ...size, height: size.height - 300 });
  await expect(bar).toBeHidden();
  await page.setViewportSize(size);
  await expect(bar).toBeVisible();
  await page.setViewportSize({ ...size, height: size.height - 300 });
  await expect(bar).toBeHidden();
});
