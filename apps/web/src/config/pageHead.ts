// Per-page <head> metadata for HTML that bots read without running JS.
// Dependency-free: shared by the build (vite.config.ts) and the Vercel function in api/.

import { LANGUAGES, type Language } from '../i18n/languages.js';
import type { Alternate } from './languagePaths.js';

export const APP_NAME = 'Skyhood';

export interface PageHead {
  language: Language;
  /** Full document title, e.g. "About · Skyhood". */
  title: string;
  description: string;
  /** Absolute canonical URL; omitted when the site's origin is unknown. */
  url?: string;
  /** The page in every language; omitted like `url`. */
  alternates?: readonly Alternate[];
  /** Absolute URL of the picture under shared links; the default one is in index.html. */
  picture?: { url: string; alt: string };
}

/** Static routes: their titles and descriptions, used by the pages and prerendered at build. */
export const STATIC_PAGES = {
  '/': {
    title: 'Weather now, tomorrow and for 14 days',
    description:
      'Current weather, hourly and 14-day forecasts, air quality and pollen for where you are.'
  },
  '/search': {
    title: 'Weather in cities around the world',
    description:
      'Find any city in the world and see its current weather, hourly and 14-day forecast.'
  },
  '/news': {
    title: 'World news: earthquakes, storms, wildfires',
    description:
      'Strong earthquakes, hurricanes, floods, wildfires and volcanic eruptions around the world, droughts and El Niño status.'
  },
  '/about': {
    title: 'About',
    description:
      'What Skyhood does, where its data comes from and how it protects your privacy. Leave feedback or suggest an idea.'
  },
  '/privacy': {
    title: 'Privacy',
    description:
      'What Skyhood stores in your browser and which weather services receive your location.'
  },
  '/terms': {
    title: 'Terms of use',
    description:
      'The rules of Skyhood: forecasts are not warnings, accounts are from age 16, and how moderation works.'
  }
} as const satisfies Record<string, { title: string; description: string }>;

export type StaticPath = keyof typeof STATIC_PAGES;

export function fullTitle(pageTitle: string): string {
  return `${pageTitle} · ${APP_NAME}`;
}

/** A `<script type="application/ld+json">` block; `<` is escaped so the data can't close the tag. */
export function jsonLdScript(data: unknown): string {
  // The data's "<" is escaped so a value can never close the <script> tag.
  return `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`;
}

/** Inserts head snippets (JSON-LD, links) just before </head>. */
export function appendToHead(html: string, ...snippets: string[]): string {
  if (!html.includes('</head>')) throw new Error('index.html has no </head>');
  return html.replace('</head>', () => `    ${snippets.join('\n    ')}\n  </head>`);
}

/** WebSite + WebApplication for the whole site; the same on every page, with absolute URLs. */
export function siteStructuredData(siteUrl: string): string {
  const home = `${siteUrl}/`;
  const languages = [...LANGUAGES];
  return jsonLdScript({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        name: APP_NAME,
        url: home,
        inLanguage: languages
      },
      {
        '@type': 'WebApplication',
        '@id': `${siteUrl}/#app`,
        name: APP_NAME,
        url: home,
        applicationCategory: 'WeatherApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript.',
        description: STATIC_PAGES['/'].description,
        inLanguage: languages,
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
      }
    ]
  });
}

/** A breadcrumb trail (Home → …), with absolute URLs, for a page deeper in the site. */
export function breadcrumbStructuredData(items: readonly { name: string; url: string }[]): string {
  return jsonLdScript({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url
    }))
  });
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

/** Replaces the content of exactly one <meta>; a missing tag means index.html changed shape. */
function replaceMeta(html: string, attribute: 'name' | 'property', key: string, value: string) {
  const pattern = new RegExp(`(<meta\\s+${attribute}="${key}"\\s+content=")[^"]*(")`, 'g');
  const matches = html.match(pattern)?.length ?? 0;
  if (matches !== 1) {
    throw new Error(`Expected one <meta ${attribute}="${key}"> in index.html, found ${matches}`);
  }
  // A function replacement: `$&`, `$'` etc. in a place name must stay literal text.
  const escaped = escapeHtml(value);
  return html.replace(pattern, (_match, start: string, end: string) => start + escaped + end);
}

/** Replaces what browsers without JS and simple bots see in the page. `content` is trusted HTML. */
export function applyNoScript(html: string, content: string): string {
  const pattern = /<noscript>[^]*?<\/noscript>/;
  if (!pattern.test(html)) throw new Error('index.html has no <noscript>');
  return html.replace(pattern, () => `<noscript>${content}</noscript>`);
}

/**
 * The page for bots that don't run JS: its text where the app would be, because the tools that take the
 * text out of a page often skip <noscript>. In a browser that got it all the same, the app replaces it,
 * and public/theme-init.js knows by the attribute that the app hasn't started yet.
 * `content` is trusted HTML.
 */
export function applyBotText(html: string, content: string): string {
  const root = '<div id="root"></div>';
  if (!html.includes(root)) throw new Error('index.html has no empty #root');
  return html
    .replace(/<noscript>[^]*?<\/noscript>\s*/, '')
    .replace(root, () => `<div id="root"><main data-bot-text>${content}</main></div>`);
}

/** index.html with this page's title, description, Open Graph / Twitter tags and canonical URL. */
export function applyPageHead(html: string, head: PageHead): string {
  if (!/<title>[^<]*<\/title>/.test(html)) throw new Error('index.html has no <title>');
  const title = escapeHtml(head.title);
  if (!html.includes('<html lang="en">')) throw new Error('index.html has no <html lang="en">');
  let result = html.replace('<html lang="en">', `<html lang="${head.language}">`);
  result = result.replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`);
  result = replaceMeta(result, 'name', 'description', head.description);
  result = replaceMeta(result, 'property', 'og:title', head.title);
  result = replaceMeta(result, 'property', 'og:description', head.description);
  result = replaceMeta(result, 'name', 'twitter:title', head.title);
  result = replaceMeta(result, 'name', 'twitter:description', head.description);
  if (head.url) {
    const url = escapeHtml(head.url);
    // og:url is only in builds that know the site's origin (SITE_URL).
    if (result.includes('property="og:url"')) {
      result = replaceMeta(result, 'property', 'og:url', head.url);
    }
    const links = [
      `<link rel="canonical" href="${url}" />`,
      ...(head.alternates ?? []).map(
        ({ hreflang, href }) =>
          `<link rel="alternate" hreflang="${hreflang}" href="${escapeHtml(href)}" />`
      )
    ];
    result = result.replace('</head>', () => `  ${links.join('\n    ')}\n  </head>`);
  }
  // Like og:url, only in builds that know the site's origin.
  if (head.picture && result.includes('property="og:image"')) {
    result = replaceMeta(result, 'property', 'og:image', head.picture.url);
    result = replaceMeta(result, 'name', 'twitter:image', head.picture.url);
    result = replaceMeta(result, 'property', 'og:image:alt', head.picture.alt);
  }
  return result;
}
