import type { Page } from '@playwright/test';
import { expect, test } from './mocks';

// Elements sticking out of the viewport, ignoring content of horizontal scrollers
// (the hourly forecast scrolls on purpose): this is the failure message when it breaks.
function findOffenders(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const insideScroller = (el: Element) => {
      for (let node = el.parentElement; node; node = node.parentElement) {
        const { overflowX } = getComputedStyle(node);
        if (overflowX === 'auto' || overflowX === 'scroll') return true;
      }
      return false;
    };
    return Array.from(document.querySelectorAll('body *'))
      .filter(el => el.getBoundingClientRect().right > viewport + 0.5 && !insideScroller(el))
      .map(el => {
        const { right } = el.getBoundingClientRect();
        const label = el.getAttribute('class') ?? '';
        return `${el.tagName.toLowerCase()}.${label.split(' ')[0]} right=${Math.round(right)} "${(el.textContent ?? '').trim().slice(0, 40)}"`;
      });
  });
}

const PAGES = [
  '/',
  '/search',
  '/search/703448',
  '/news',
  '/about',
  '/about#feedback',
  '/privacy',
  '/terms',
  '/no-such-page'
];

// Labels differ in length, so the narrow layouts are checked in every language.
for (const width of [320, 375, 768]) {
  for (const locale of ['en-US', 'ru-RU', 'uk-UA']) {
    test.describe(`at ${width} px in ${locale}`, () => {
      test.use({ viewport: { width, height: 800 }, locale });

      test('no page scrolls horizontally', async ({ page }) => {
        for (const path of PAGES) {
          await page.goto(path);
          // Every page has its content: not the loading state.
          await expect(page.locator('main [data-loading]')).toHaveCount(0);
          if (path === '/' || path === '/search/703448') {
            await expect(page.getByTestId('daily-item')).toHaveCount(7);
          } else if (path === '/search') {
            await expect(page.getByRole('combobox').first()).toBeVisible();
          } else {
            await expect(page.locator('main h1')).toBeVisible();
          }
          expect(await findOffenders(page), path).toEqual([]);
        }
      });
    });
  }
}
