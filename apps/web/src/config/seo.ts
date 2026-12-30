// Build-time SEO files. Used by the Vite plugin in vite.config.ts (Node), kept here to be unit-tested.

import { faqItems } from './faq.ts';
import { LISTED_CITIES, listedCityName, type ListedCity } from './cities.ts';
import { FORUM_PATH } from './forumPaths.ts';
import { alternates, localizedPath } from './languagePaths.ts';
import {
  applyBotText,
  applyNoScript,
  applyPageHead,
  escapeHtml,
  fullTitle,
  siteStructuredData,
  STATIC_PAGES,
  type StaticPath
} from './pageHead.ts';

export { siteStructuredData };
import { BOT_TEXTS } from './botTexts.ts';
import { LINK_TEXTS, sharePicturePath } from './sharedLinks.ts';
import { DEFAULT_LANGUAGE, LANGUAGES, type Language } from '../i18n/languages.ts';
import { enPages, type PageMessages } from '../i18n/messages/en.pages.ts';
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

const PAGE_MESSAGES: Record<Language, PageMessages> = { en: enPages, uk: ukPages, ru: ruPages };

/** Indexable static routes; the sitemap also has the cities of cities.ts. */
export const STATIC_PATHS = Object.keys(STATIC_PAGES) as StaticPath[];

export interface StaticPage {
  path: StaticPath;
  language: Language;
}

/** The app without a page of its own: what every address without a file gets (vercel.json, vite.config.ts). */
export const APP_SHELL_FILE = 'app.html';

/** Pages prerendered as their own HTML file, in every language. The English "/" is index.html: `homePage`. */
export const PRERENDERED_PAGES: readonly StaticPage[] = LANGUAGES.flatMap(language =>
  STATIC_PATHS.map(path => ({ path, language }))
).filter(({ path, language }) => path !== '/' || language !== DEFAULT_LANGUAGE);

/** "/about" → "about.html", "/uk/about" → "about.uk.html" (vercel.json rewrites the routes). */
export function staticPageFile({ path, language }: StaticPage): string {
  const name = path === '/' ? 'home' : path.slice(1);
  return language === DEFAULT_LANGUAGE ? `${name}.html` : `${name}.${language}.html`;
}

function cityLink(city: ListedCity, language: Language): string {
  const href = localizedPath(`/search/${city[0]}`, language);
  const text = LINK_TEXTS[language].cityTitle(listedCityName(city, language));
  return `<li><a href="${href}">${escapeHtml(text)}</a></li>`;
}

/** Links to the listed cities, for bots that don't run JS. */
function cityLinks(language: Language): string {
  const items = LISTED_CITIES.map(city => cityLink(city, language));
  const { title, description } = PAGE_TEXTS[language]['/search'];
  return `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><ul>${items.join('')}</ul>`;
}

/** What this build has: the texts promise nothing else. */
export interface BuildFeatures {
  hasAccounts: boolean;
  hasForum: boolean;
}

const paragraph = (text: string) => `<p>${escapeHtml(text)}</p>`;
const titled = ({ title, text }: { title: string; text: string }) =>
  `<h2>${escapeHtml(title)}</h2>${paragraph(text)}`;

/** The same words as on the About page. */
function aboutText(language: Language, { hasAccounts }: BuildFeatures): string {
  const { title, lead, features, account, chat, faq } = PAGE_MESSAGES[language].about;
  const { security } = features;
  return [
    `<h1>${escapeHtml(title)}</h1>${paragraph(lead)}`,
    titled(features.result),
    titled({
      title: security.title,
      text: hasAccounts ? security.textWithAccounts : security.textWithMonitoring
    }),
    titled(features.tool),
    ...(hasAccounts ? [titled(account), titled(chat)] : []),
    `<h2>${escapeHtml(faq.title)}</h2>`,
    ...faqItems(faq, hasAccounts).map(
      ({ question, answer }) => `<h3>${escapeHtml(question)}</h3>${paragraph(answer)}`
    )
  ].join('');
}

/** The home page shows the weather around its reader, which no bot has: here is what it can do. */
export function homeText(
  language: Language,
  { hasForum }: Pick<BuildFeatures, 'hasForum'>
): string {
  const { title, description } = PAGE_TEXTS[language]['/'];
  const { lead, features } = PAGE_MESSAGES[language].about;
  const pages = STATIC_PATHS.filter(path => path !== '/').map(
    path =>
      `<li><a href="${localizedPath(path, language)}">${escapeHtml(PAGE_TEXTS[language][path].title)}</a></li>`
  );
  if (hasForum) {
    const { title } = PAGE_MESSAGES[language].forum.meta;
    pages.push(
      `<li><a href="${localizedPath(FORUM_PATH, language)}">${escapeHtml(title)}</a></li>`
    );
  }
  const cities = LISTED_CITIES.slice(0, HOME_CITIES).map(city => cityLink(city, language));
  return [
    `<h1>Skyhood: ${escapeHtml(title)}</h1>${paragraph(description)}${paragraph(lead)}`,
    paragraph(features.result.text),
    `<h2>${LINK_TEXTS[language].otherCities}</h2><ul>${cities.join('')}</ul>`,
    `<h2>${BOT_TEXTS[language].sections}</h2><ul>${pages.join('')}</ul>`
  ].join('');
}

const HOME_CITIES = 10;

/**
 * Pages for bots that don't run JS, with their text: vercel.json sends them there by their user agent.
 * The news and the cities change all the time and come from api/city-preview.ts. The English home page
 * is index.html, which Vercel serves before it looks at any rule: `homePage`.
 */
export function botPages(
  indexHtml: string,
  siteUrl: string | undefined,
  features: BuildFeatures
): { fileName: string; source: string }[] {
  const texts: Partial<Record<StaticPath, (language: Language) => string>> = {
    '/': language => homeText(language, features),
    '/search': cityLinks,
    '/about': language => aboutText(language, features)
  };
  return staticPages(indexHtml, siteUrl).flatMap(({ page, fileName, source }) => {
    const content = texts[page.path]?.(page.language);
    return content ? [{ fileName: `bots/${fileName}`, source: applyBotText(source, content) }] : [];
  });
}

function withHead(html: string, { path, language }: StaticPage, siteUrl: string | undefined) {
  const title = fullTitle(PAGE_TEXTS[language][path].title);
  return applyPageHead(html, {
    language,
    title,
    description: PAGE_TEXTS[language][path].description,
    ...(siteUrl && {
      url: siteUrl + localizedPath(path, language),
      alternates: alternates(path, siteUrl),
      picture: { url: siteUrl + sharePicturePath(language), alt: title }
    })
  });
}

/** Prerendered copies of index.html, one per static page, with that page's head tags. */
export function staticPages(indexHtml: string, siteUrl: string | undefined) {
  return PRERENDERED_PAGES.map(page => {
    const html =
      page.path === '/search' ? applyNoScript(indexHtml, cityLinks(page.language)) : indexHtml;
    return { page, fileName: staticPageFile(page), source: withHead(html, page, siteUrl) };
  });
}

/** People and bots get the same file at "/", so the text for bots is only in <noscript>. */
export function homePage(appShell: string, siteUrl: string | undefined): string {
  return withHead(appShell, { path: '/', language: DEFAULT_LANGUAGE }, siteUrl);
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

export function robotsTxt(siteUrl: string | undefined, hasForum = false): string {
  const lines = ['User-agent: *', 'Allow: /'];
  if (siteUrl) lines.push('', `Sitemap: ${siteUrl}/sitemap.xml`);
  // Its conversations come and go: api/city-preview.ts writes this one.
  if (siteUrl && hasForum) lines.push(`Sitemap: ${siteUrl}/forum-sitemap.xml`);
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
