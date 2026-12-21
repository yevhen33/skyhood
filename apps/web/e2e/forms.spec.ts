import { expect, test } from './mocks';

test('feedback form opens on About, validates, then sends a valid message', async ({ page }) => {
  await page.goto('/about');
  const form = page.getByRole('form', { name: 'Leave feedback' });
  // Both forms start closed, so the page stays short.
  await expect(form.getByLabel(/Full name/)).toBeHidden();
  await page.locator('summary', { hasText: 'Leave feedback' }).click();
  await form.getByRole('button', { name: 'Send' }).click();

  await expect(page.getByText('Please enter at least 2 characters')).toBeVisible();
  await expect(page.getByText('You need to accept the privacy policy')).toBeVisible();
  await expect(form.getByLabel(/Full name/)).toBeFocused();

  await form.getByLabel(/Full name/).fill('Olena Kovalenko');
  await form.getByLabel(/Email/).fill('olena@example.com');
  await form.getByRole('radio', { name: 'Good', exact: true }).check();
  await form.getByLabel(/Your message/).fill('Great app, thanks a lot!');
  await form.getByRole('checkbox', { name: /privacy policy/ }).check();
  await form.getByRole('button', { name: 'Send' }).click();

  await expect(page.getByRole('status').filter({ hasText: 'Thank you!' })).toBeVisible();
});

test('feedback form keeps the text when sending fails', async ({ page }) => {
  await page.route('**/api/contact', route => route.fulfill({ status: 502, body: '{}' }));
  await page.goto('/about#feedback');
  const form = page.getByRole('form', { name: 'Leave feedback' });
  await form.getByLabel(/Full name/).fill('Olena Kovalenko');
  await form.getByLabel(/Email/).fill('olena@example.com');
  await form.getByRole('radio', { name: 'Good', exact: true }).check();
  await form.getByRole('checkbox', { name: /privacy policy/ }).check();
  await form.getByRole('button', { name: 'Send' }).click();

  await expect(page.getByText(/Couldn't send your message/)).toBeVisible();
  await expect(form.getByLabel(/Full name/)).toHaveValue('Olena Kovalenko');
});

test('idea form opens from the keyboard and keeps its text when closed', async ({ page }) => {
  await page.goto('/about');
  await page.locator('summary', { hasText: 'Share your ideas' }).focus();
  await page.keyboard.press('Enter');
  const idea = page.getByLabel(/Your idea/);
  await idea.fill('A widget for the home screen');

  await page.locator('summary', { hasText: 'Share your ideas' }).press('Enter');
  await expect(idea).toBeHidden();
  await page.locator('summary', { hasText: 'Share your ideas' }).press('Enter');
  await expect(idea).toHaveValue('A widget for the home screen');
});

test('unknown routes show the 404 page', async ({ page }) => {
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page).toHaveTitle('Page not found · Skyhood');
});
