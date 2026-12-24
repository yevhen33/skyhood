// Build-time SEO files. Used by the Vite plugin in vite.config.ts (Node), kept here to be unit-tested.

import { LISTED_CITIES } from './cities.ts';
import { alternates, localizedPath } from './languagePaths.ts';
import {
  applyNoScript,
  applyPageHead,
  escapeHtml,
  fullTitle,
  siteStructuredData,
  STATIC_PAGES,
  type StaticPath
} from './pageHead.ts';

export { siteStructuredData };
import { LINK_TEXTS, sharePicturePath } from './sharedLinks.ts';
import { DEFAULT_LANGUAGE, LANGUAGES, type Language } from '../i18n/languages.ts';
import { ru } from '../i18n/messages/ru.ts';
import { ruPages } from '../i18n/messages/ru.pages.ts';
import { uk } from '../i18n/messages/uk.ts';
import { ukPages } from '../i18n/messages/uk.pages.ts';

/** Titles and descriptions as the pages themselves show them. */
const PAGE_TEXTS: Record<Language, Record<StaticPath, { title: string; description: string }>> = {
  en: STATIC_PAGES,
  uk: {
    '/': uk.home.meta,
    '/search': uk.search.meta,
    '/news': ukPages.news.meta,
    '/about': ukPages.about.meta,
    '/privacy': ukPages.privacy.meta,
    '/terms': ukPages.terms.meta
  },
  ru: {
    '/': ru.home.meta,
    '/search': ru.search.meta,
    '/news': ruPages.news.meta,
    '/about': ruPages.about.meta,
    '/privacy': ruPages.privacy.meta,
    '/terms': ruPages.terms.meta
  }
};

/** Indexable static routes; the sitemap also has the cities of cities.ts. */
export const STATIC_PATHS = Object.keys(STATIC_PAGES) as StaticPath[];

export interface StaticPage {
  path: StaticPath;
  language: Language;
}

/**
 * Pages prerendered as their own HTML file, in every language. The English "/" keeps index.html as
 * is: it's also the SPA fallback for every other URL, so its tags stay generic. Its languages are
 * in the sitemap.
 */
export const PRERENDERED_PAGES: readonly StaticPage[] = LANGUAGES.flatMap(language =>
  STATIC_PATHS.map(path => ({ path, language }))
).filter(({ path, language }) => path !== '/' || language !== DEFAULT_LANGUAGE);

/** "/about" → "about.html", "/uk/about" → "about.uk.html" (vercel.json rewrites the routes). */
export function staticPageFile({ path, language }: StaticPage): string {
  const name = path === '/' ? 'home' : path.slice(1);
  return language === DEFAULT_LANGUAGE ? `${name}.html` : `${name}.${language}.html`;
}

/** Links to the listed cities, for bots that don't run JS. */
function cityLinks(language: Language): string {
  const column = { en: 1, uk: 2, ru: 3 } as const;
  const items = LISTED_CITIES.map(city => {
    const href = localizedPath(`/search/${city[0]}`, language);
    const text = LINK_TEXTS[language].cityTitle(city[column[language]]);
    return `<li><a href="${href}">${escapeHtml(text)}</a></li>`;
  });
  const { title, description } = PAGE_TEXTS[language]['/search'];
  return `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><ul>${items.join('')}</ul>`;
}

/** Prerendered copies of index.html, one per static page, with that page's head tags. */
export function staticPages(indexHtml: string, siteUrl: string | undefined) {
  return PRERENDERED_PAGES.map(page => {
    const { path, language } = page;
    const title = fullTitle(PAGE_TEXTS[language][path].title);
    const html = path === '/search' ? applyNoScript(indexHtml, cityLinks(language)) : indexHtml;
    return {
      fileName: staticPageFile(page),
      source: applyPageHead(html, {
        language,
        title,
        description: PAGE_TEXTS[language][path].description,
        ...(siteUrl && {
          url: siteUrl + localizedPath(path, language),
          alternates: alternates(path, siteUrl),
          picture: { url: siteUrl + sharePicturePath(language), alt: title }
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

/** Every page in every language, each with links to its translations. */
export function sitemapXml(siteUrl: string): string {
  const paths = [...STATIC_PATHS, ...LISTED_CITIES.map(([id]) => `/search/${id}`)];
  const urls = paths.flatMap(path => {
    const links = alternates(path, siteUrl)
      .map(
        ({ hreflang, href }) =>
          `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${href}"/>`
      )
      .join('\n');
    return LANGUAGES.map(
      language =>
        `  <url>\n    <loc>${siteUrl}${localizedPath(path, language)}</loc>\n${links}\n  </url>`
    );
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>\n'
  ].join('\n');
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
