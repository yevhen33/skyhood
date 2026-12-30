/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import svgr from 'vite-plugin-svgr';
import { VitePWA } from 'vite-plugin-pwa';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import { visualizer } from 'rollup-plugin-visualizer';
import vercelConfig from './vercel.json' with { type: 'json' };
import { devApiPlugin } from './scripts/dev-api.ts';
import { runtimeCaching } from './src/config/runtimeCaching.ts';
import {
  absoluteHeadTags,
  APP_SHELL_FILE,
  siteStructuredData,
  resolveSiteUrl,
  robotsTxt,
  sitemapXml,
  botPages,
  homePage,
  homeText,
  PRERENDERED_PAGES,
  staticPageFile,
  staticPages
} from './src/config/seo.ts';
import { applyNoScript } from './src/config/pageHead.ts';

// `vite preview` serves the production headers from vercel.json so the CSP can be checked locally.
const productionHeaders = Object.fromEntries(
  vercelConfig.headers
    .filter(rule => rule.source === '/(.*)' && !('has' in rule))
    .flatMap(rule => rule.headers)
    .map(header => [header.key, header.value])
);

// Identifies this build: busts the persisted query cache and names the Sentry release.
const BUILD_ID = process.env.VERCEL_GIT_COMMIT_SHA ?? new Date().toISOString();

// Sentry environment: production (main), develop (the test site), preview (other branches);
// outside Vercel, local for a build and the Vite mode otherwise. Vercel builds every deployment
// in production mode, so the mode alone can't tell them apart.
function sentryEnvironment(mode: string): string {
  if (process.env.VERCEL_ENV === 'production') return 'production';
  if (process.env.VERCEL_ENV === 'preview') {
    return process.env.VERCEL_GIT_COMMIT_REF === 'develop' ? 'develop' : 'preview';
  }
  return mode === 'production' ? 'local' : mode;
}

// Visits are counted only on the production site; set in the environment, the value wins.
if (process.env.VERCEL_ENV === 'production') process.env.VITE_COUNT_VISITS ??= 'true';
// The forum (#314) isn't open on the production site yet; the value set there wins too.
// isForumOpen() in api/_forumPage.ts has the same rule.
if (process.env.VERCEL_ENV === 'production') process.env.VITE_FORUM_HIDDEN ||= 'true';

// Source maps are built only to be uploaded to Sentry, then deleted: they're never deployed.
const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN;

/**
 * Emits robots.txt (+ sitemap.xml), the absolute Open Graph tags, and a prerendered HTML file per
 * static route so link-preview bots (which don't run JS) see that page's title and description.
 */
function seoPlugin(): Plugin {
  const siteUrl = resolveSiteUrl(process.env);
  return {
    name: 'skyhood-seo',
    // After Vite has emitted index.html, so the copies get the final asset links.
    enforce: 'post',
    transformIndexHtml: html =>
      html.replace(
        '<!-- seo:absolute-tags -->',
        siteUrl ? `${absoluteHeadTags(siteUrl)}\n    ${siteStructuredData(siteUrl)}` : ''
      ),
    generateBundle(_options, bundle) {
      if (!siteUrl) {
        this.warn('SITE_URL is not set: og:image, og:url and the sitemap are left out.');
      }
      const hasSupabase = Boolean(
        process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_PUBLISHABLE_KEY
      );
      const features = {
        hasAccounts: hasSupabase && process.env.VITE_ACCOUNTS_HIDDEN !== 'true',
        hasForum: hasSupabase && process.env.VITE_FORUM_HIDDEN !== 'true'
      };
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: robotsTxt(siteUrl, features.hasForum)
      });

      const index = bundle['index.html'];
      if (index?.type !== 'asset' || typeof index.source !== 'string') {
        this.error('index.html is missing from the bundle');
      }
      for (const page of staticPages(index.source, siteUrl)) {
        this.emitFile({ type: 'asset', fileName: page.fileName, source: page.source });
      }
      for (const page of botPages(index.source, siteUrl, features)) {
        this.emitFile({ type: 'asset', fileName: page.fileName, source: page.source });
      }
      // After the copies above, which have texts of their own. It also answers for every address without
      // a file, so people without JS must still learn what is missing.
      index.source = applyNoScript(
        index.source,
        `<p>You need to enable JavaScript to run this app.</p>${homeText('en', features)}`
      );
      this.emitFile({ type: 'asset', fileName: APP_SHELL_FILE, source: index.source });
      index.source = homePage(index.source, siteUrl);
      if (siteUrl) {
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(siteUrl) });
      }
    }
  };
}

/** Adds src/firstLoad.ts to the page. A second script in index.html would be bundled into the app. */
function firstLoadPlugin(): Plugin {
  return {
    name: 'skyhood-first-load',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        const chunk = Object.values(bundle ?? {}).find(
          file => file.type === 'chunk' && file.isEntry && file.name === 'firstLoad'
        );
        if (!chunk) throw new Error('The chunk of src/firstLoad.ts is missing');
        const src = `/${chunk.fileName}`;
        // Deferred and first: it loads code of the app, which needs the whole page and its styles.
        const attrs = { type: 'module', crossorigin: true, src };
        return [{ tag: 'script', attrs, injectTo: 'head-prepend' }];
      }
    }
  };
}

export default defineConfig(({ mode }) => ({
  // .env files live in the repository root, shared by all apps.
  envDir: '../..',
  define: {
    // Busts the persisted React Query cache whenever a new build ships (data shapes may change).
    __BUILD_ID__: JSON.stringify(BUILD_ID),
    __SENTRY_ENVIRONMENT__: JSON.stringify(sentryEnvironment(mode))
  },
  plugins: [
    react(),
    tailwindcss(),
    svgr(),
    firstLoadPlugin(),
    seoPlugin(),
    devApiPlugin(),
    // `npm run analyze` writes an interactive treemap of the bundle to dist/stats.html.
    process.env.ANALYZE
      ? visualizer({
          filename: process.env.ANALYZE === 'json' ? 'dist/stats.json' : 'dist/stats.html',
          template: process.env.ANALYZE === 'json' ? 'raw-data' : 'treemap',
          gzipSize: true
        })
      : null,
    sentryAuthToken
      ? sentryVitePlugin({
          org: process.env.SENTRY_ORG,
          project: process.env.SENTRY_PROJECT,
          authToken: sentryAuthToken,
          release: { name: BUILD_ID },
          // Every map of the build, also the hidden ones turned on below, and even if the upload fails.
          sourcemaps: { delete: true },
          telemetry: false
        })
      : null,
    VitePWA({
      registerType: 'prompt',
      // Registered from src/pwa/UpdatePrompt.tsx, so no inline script is needed (CSP).
      injectRegister: false,
      manifest: {
        id: '/',
        name: 'Skyhood',
        short_name: 'Skyhood',
        description:
          'Current weather, hourly and 14-day forecasts, air quality and pollen for any city.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#fdfcfb',
        background_color: '#fdfcfb',
        categories: ['weather', 'utilities'],
        shortcuts: [
          { name: 'Search', url: '/search' },
          { name: 'News', url: '/news' }
        ],
        // Android shows them in a larger install dialog.
        screenshots: [
          {
            src: 'screenshots/phone.jpg',
            sizes: '780x1688',
            type: 'image/jpeg',
            form_factor: 'narrow',
            label: 'The weather now and for the next 24 hours'
          },
          {
            src: 'screenshots/desktop.jpg',
            sizes: '1280x800',
            type: 'image/jpeg',
            form_factor: 'wide',
            label: 'The weather now and for the next 24 hours'
          }
        ],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        // Its maps would be built after the Sentry plugin deletes maps, and nothing needs them.
        sourcemap: false,
        globPatterns: ['**/*.{js,css,html,woff2,svg,png,ico,txt}'],
        // One page is enough offline: the app shell. The per-route copies exist only for bots.
        // The map library needs a connection anyway and weighs more than the rest of the app. Its
        // name changes only with its version, so an old app still finds it after a deployment;
        // our own part of the map changes often and has to be precached for that.
        globIgnores: [
          'index.html',
          ...PRERENDERED_PAGES.map(staticPageFile),
          'bots/**',
          'push.js',
          'email/**',
          'assets/maplibre*'
        ],
        // Shows the weather warnings.
        importScripts: ['push.js'],
        navigateFallback: `/${APP_SHELL_FILE}`,
        // vercel.json redirects them, which the app itself doesn't.
        navigateFallbackDenylist: [/^\/(en|ua)([/?]|$)/],
        cleanupOutdatedCaches: true,
        runtimeCaching
      }
    })
  ],
  build: {
    // dist/.vite/manifest.json lets scripts/check-bundle-size.mjs find the initial chunks.
    manifest: true,
    sourcemap: sentryAuthToken ? 'hidden' : false,
    rolldownOptions: {
      input: { index: 'index.html', firstLoad: 'src/firstLoad.ts' },
      output: {
        // Named vendor chunks: readable build output, and app deploys don't bust their cache.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'router', test: /node_modules[\\/]react-router[\\/]/ },
            { name: 'query', test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: 'maplibre', test: /node_modules[\\/]maplibre-gl[\\/]/ },
            { name: 'forms', test: /node_modules[\\/](react-hook-form|@hookform)[\\/]/ },
            // What src/firstLoad.ts shares with the app: in a file of the app it would wait for all of it.
            {
              name: 'start',
              priority: 1,
              test: /src[\\/](lib[\\/](firstRequests|unitDefaults|weatherUrls)|i18n[\\/]languages|config[\\/]languagePaths)\.ts|preload-helper/
            },
            // Our code that every page starts with. Otherwise each module shared with a lazy page
            // becomes a file of its own, and a dozen tiny files cost a network round trip.
            {
              name: 'app',
              tags: ['$initial'],
              test: /[\\/](apps[\\/]web|packages[\\/]ui)[\\/]src[\\/](?!firstLoad\.ts)/
            }
          ]
        }
      }
    }
  },
  server: { port: 8008 },
  preview: { port: 8008, headers: productionHeaders },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // e2e/*.spec.ts are Playwright tests (npm run e2e).
    include: ['src/**/*.test.{ts,tsx}', 'api/**/*.test.ts'],
    css: false,
    // As in CI, whatever is in .env.local. Tests of accounts set their own.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
    // Longer than asyncUtilTimeout in setup.ts, so that a failed wait says what it waited for.
    testTimeout: 20_000,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'api/**/*.ts'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'api/**/*.test.ts',
        'src/test/**',
        'src/main.tsx',
        'src/**/*.d.ts'
      ],
      reporter: ['text-summary', 'html'],
      // CI fails below these (npm run test:coverage). Current: ~94 / 88 / 93 / 95.
      thresholds: { statements: 90, branches: 85, functions: 90, lines: 90 }
    }
  }
}));
