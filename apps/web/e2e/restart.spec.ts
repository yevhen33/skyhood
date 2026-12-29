import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
// Not from ./mocks: a mocked page has no HTTP cache, and the cache is what is tested here.
import { expect, test } from '@playwright/test';

const EARLY_SCRIPT = readFileSync('public/theme-init.js');
const PAGE = `<!doctype html><script src="/theme-init.js"></script>
<link rel="modulepreload" href="/assets/part.js"><div id="root"></div>
<script type="module" src="/assets/index.js"></script>`;
const FILES: Record<string, string> = {
  '/assets/index.js':
    'import { text } from "./part.js"; document.querySelector("#root").textContent = text;',
  '/assets/part.js': 'export const text = "started";'
};

let server: Server;
let pages: number;
let areFilesThere: () => boolean;

test.beforeEach(async () => {
  pages = 0;
  server = createServer((request, response) => {
    const url = request.url ?? '/';
    if (url === '/') {
      pages += 1;
      response.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-cache' });
      response.end(PAGE);
      return;
    }
    const isAsset = url.startsWith('/assets/');
    const body = url === '/theme-init.js' ? EARLY_SCRIPT : areFilesThere() ? FILES[url] : undefined;
    response.writeHead(body ? 200 : 404, {
      'Content-Type': 'text/javascript',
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

test('a page that came before its files starts by itself', async ({ page }) => {
  areFilesThere = () => pages > 1;
  await page.goto(address());
  await expect(page.locator('#root')).toHaveText('started');
  expect(pages).toBeLessThanOrEqual(3);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

test('a page whose files are gone stops reloading', async ({ page }) => {
  areFilesThere = () => false;
  // The waits between the attempts add up to 20 seconds.
  await page.clock.install();
  await page.goto(address());
  for (let step = 0; step < 12; step += 1) {
    await page.clock.runFor(8000);
    await page.waitForTimeout(150);
  }
  expect(pages).toBe(4);
});
