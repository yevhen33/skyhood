// Build-time SEO files. Used by the Vite plugin in vite.config.ts (Node), kept here to be unit-tested.

import { LISTED_CITIES } from './cities.ts';
import {
  applyNoScript,
  applyPageHead,
  escapeHtml,
  fullTitle,
  STATIC_PAGES,
  type StaticPath
} from './pageHead.ts';
import {
  LINK_TEXTS,
  SHARED_HOME_LANGUAGES,
  sharedHomePath,
  sharePicturePath
} from './sharedLinks.ts';
import type { Language } from '../i18n/languages.ts';

/** Indexable static routes; the sitemap also has the cities of cities.ts. */
export const STATIC_PATHS = Object.keys(STATIC_PAGES) as StaticPath[];

/**
 * Routes prerendered as their own HTML file. "/" keeps index.html as is: it's also the SPA
 * fallback for every other URL, so its tags stay generic.
 */
export const PRERENDERED_PATHS = STATIC_PATHS.filter(path => path !== '/');

/** "/about" → "about.html" (vercel.json rewrites the route to it). */
export function staticPageFile(path: StaticPath): string {
  return `${path.slice(1)}.html`;
}

/** Links to the listed cities, for bots that don't run JS. */
function cityLinks(): string {
  const items = LISTED_CITIES.map(
    ([id, name]) => `<li><a href="/search/${id}">Weather in ${escapeHtml(name)}</a></li>`
  );
  const { title, description } = STATIC_PAGES['/search'];
  return `<h1>${title}</h1><p>${description}</p><ul>${items.join('')}</ul>`;
}

/** Prerendered copies of index.html, one per static route, with that route's head tags. */
export function staticPages(indexHtml: string, siteUrl: string | undefined) {
  return PRERENDERED_PATHS.map(path => ({
    fileName: staticPageFile(path),
    source: applyPageHead(path === '/search' ? applyNoScript(indexHtml, cityLinks()) : indexHtml, {
      title: fullTitle(STATIC_PAGES[path].title),
      description: STATIC_PAGES[path].description,
      url: siteUrl ? `${siteUrl}${path}` : undefined
    })
  }));
}

/** "uk" → "home.uk.html" (vercel.json rewrites /uk to it). */
export function sharedHomeFile(language: Language): string {
  return `home.${language}.html`;
}

/** Copies of index.html for shared links to the home page, in the sender's language. */
export function sharedHomePages(indexHtml: string, siteUrl: string | undefined) {
  return SHARED_HOME_LANGUAGES.map(language => {
    const { homeTitle, homeDescription } = LINK_TEXTS[language];
    return {
      fileName: sharedHomeFile(language),
      source: applyPageHead(indexHtml, {
        title: fullTitle(homeTitle),
        description: homeDescription,
        ...(siteUrl && {
          url: `${siteUrl}/`,
          sharedUrl: `${siteUrl}${sharedHomePath(language)}`,
          picture: { url: `${siteUrl}${sharePicturePath(language)}`, alt: fullTitle(homeTitle) }
        })
      })
    };
  });
}

/**
 * The public origin, from SITE_URL or Vercel's production domain. Without it the build still
 * works, but tags that require absolute URLs (og:url, og:image, Sitemap) are left out.
 */
export function resolveSiteUrl(env: Record<string, string | undefined>): string | undefined {
  const raw =
    env.SITE_URL ??
    (env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined);
  if (!raw) return undefined;
  const url = new URL(raw);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`SITE_URL must be an http(s) URL, got ${raw}`);
  }
  return url.origin;
}

export function robotsTxt(siteUrl: string | undefined): string {
  const lines = ['User-agent: *', 'Allow: /'];
  if (siteUrl) lines.push('', `Sitemap: ${siteUrl}/sitemap.xml`);
  return `${lines.join('\n')}\n`;
}

export function sitemapXml(siteUrl: string): string {
  const paths = [...STATIC_PATHS, ...LISTED_CITIES.map(([id]) => `/search/${id}`)];
  const urls = paths.map(path => `  <url><loc>${siteUrl}${path}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Open Graph / Twitter tags that must be absolute URLs. */
export function absoluteHeadTags(siteUrl: string): string {
  const image = `${siteUrl}${sharePicturePath('en')}`;
  return [
    `<meta property="og:url" content="${siteUrl}/" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta name="twitter:image" content="${image}" />`
  ].join('\n    ');
}
