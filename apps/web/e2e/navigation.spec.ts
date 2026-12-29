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

test('on phones News is in the header and Home is not', async ({ page }) => {
  await page.goto('/privacy');
  const nav = page.getByRole('banner').getByRole('navigation');
  await expect(nav.getByRole('link', { name: 'Home' })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'About', exact: true })).toBeHidden();

  await nav.getByRole('link', { name: 'News' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'World news' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'News' })).toHaveAttribute('aria-current', 'page');
});
