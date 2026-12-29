import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
// Not from ./mocks: a mocked page has no HTTP cache, and the cache is what is tested here.
import { expect, test, type Page } from '@playwright/test';

const EARLY_SCRIPT = readFileSync('public/theme-init.js');
const PAGE = `<!doctype html><script src="/theme-init.js"></script>
<link rel="stylesheet" href="/assets/index.css"><link rel="modulepreload" href="/assets/part.js">
<script type="module" src="/assets/early.js"></script><div id="root"></div>
<script type="module" src="/assets/index.js"></script>`;
const FILES: Record<string, string> = {
  '/assets/index.js':
    'import { text } from "./part.js"; document.querySelector("#root").innerHTML = `<p>${text}</p>`;',
  '/assets/part.js': 'export const text = "started";',
  // As src/firstLoad.ts: the app does without it.
  '/assets/early.js': '',
  '/assets/index.css': '#root { color: rgb(1, 2, 3); }'
};

let server: Server;
let html: string;
let pages: number;
let styles: number;
let isThere: (url: string) => boolean;

test.beforeEach(async () => {
  html = PAGE;
  pages = 0;
  styles = 0;
  server = createServer((request, response) => {
    const url = request.url ?? '/';
    if (url === '/') {
      pages += 1;
      response.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-cache' });
      response.end(html);
      return;
    }
    if (url.endsWith('.css')) styles += 1;
    const isAsset = url.startsWith('/assets/');
    const body = url === '/theme-init.js' ? EARLY_SCRIPT : isThere(url) ? FILES[url] : undefined;
    response.writeHead(body === undefined ? 404 : 200, {
      'Content-Type': url.endsWith('.css') ? 'text/css' : 'text/javascript',
      // As on Vercel: a missing file is as immutable as one that is there.
      'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache'
    });
    response.end(body);
  });
  await new Promise<void>(resolve => server.listen(0, resolve));
});

test.afterEach(() => {
  server.closeAllConnections();
  server.close();
});

const address = () => `http://localhost:${(server.address() as AddressInfo).port}/`;

/** Lets the waits of the page pass, with the requests between them. */
async function pass(page: Page, seconds: number): Promise<void> {
  for (let passed = 0; passed < seconds; passed += 4) {
    await page.clock.runFor(4000);
    await page.waitForTimeout(80);
  }
}

test('a page that came before its files starts by itself', async ({ page }) => {
  let isDeployed = false;
  isThere = () => isDeployed;
  await page.clock.install();
  await page.goto(address());
  await pass(page, 30);
  await expect(page.locator('#root')).toBeEmpty();
  isDeployed = true;
  await pass(page, 12);
  await expect(page.locator('#root')).toHaveText('started');
  await expect(page.locator('#root')).toHaveCSS('color', 'rgb(1, 2, 3)');
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

test('the text for bots does not count as a start', async ({ page }) => {
  let isDeployed = false;
  isThere = () => isDeployed;
  html = PAGE.replace('id="root">', 'id="root"><main data-bot-text>Weather</main>');
  await page.clock.install();
  await page.goto(address());
  await pass(page, 30);
  await expect(page.locator('#root')).toHaveText('Weather');
  isDeployed = true;
  await pass(page, 12);
  await expect(page.locator('#root')).toHaveText('started');
});

test('a page whose files are gone stops reloading', async ({ page }) => {
  isThere = () => false;
  await page.clock.install();
  await page.goto(address());
  await pass(page, 120);
  expect(pages).toBe(4);
  // About five minutes for styles that may still come, then no more.
  await pass(page, 340);
  const asked = styles;
  await pass(page, 40);
  expect(styles).toBe(asked);
});

test('a page that has started is never reloaded, and gets its styles later', async ({ page }) => {
  let isDeployed = false;
  isThere = url => isDeployed || !/early|css/.test(url);
  await page.clock.install();
  await page.goto(address());
  await expect(page.locator('#root')).toHaveText('started');
  await pass(page, 32);
  isDeployed = true;
  await pass(page, 12);
  await expect(page.locator('#root')).toHaveCSS('color', 'rgb(1, 2, 3)');
  expect(pages).toBe(1);
});
