// Per-page <head> metadata for HTML that bots read without running JS.
// Dependency-free: shared by the build (vite.config.ts) and the Vercel function in api/.

export const APP_NAME = 'Skyhood';

export interface PageHead {
  /** Full document title, e.g. "About · Skyhood". */
  title: string;
  description: string;
  /** Absolute canonical URL; omitted when the site's origin is unknown. */
  url?: string;
  /** What messengers take as the page's address, when it differs: it keeps the link's language. */
  sharedUrl?: string;
  /** Absolute URL of the picture under shared links; the default one is in index.html. */
  picture?: { url: string; alt: string };
}

/** Static routes: their titles and descriptions, used by the pages and prerendered at build. */
export const STATIC_PAGES = {
  '/': {
    title: 'Weather for your location',
    description:
      'Current weather, hourly and 14-day forecasts, air quality and pollen for where you are.'
  },
  '/search': {
    title: 'Search cities',
    description:
      'Find any city in the world and see its current weather, hourly and 14-day forecast.'
  },
  '/news': {
    title: 'World news',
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

/** index.html with this page's title, description, Open Graph / Twitter tags and canonical URL. */
export function applyPageHead(html: string, head: PageHead): string {
  if (!/<title>[^<]*<\/title>/.test(html)) throw new Error('index.html has no <title>');
  const title = escapeHtml(head.title);
  let result = html.replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`);
  result = replaceMeta(result, 'name', 'description', head.description);
  result = replaceMeta(result, 'property', 'og:title', head.title);
  result = replaceMeta(result, 'property', 'og:description', head.description);
  result = replaceMeta(result, 'name', 'twitter:title', head.title);
  result = replaceMeta(result, 'name', 'twitter:description', head.description);
  if (head.url) {
    const url = escapeHtml(head.url);
    // og:url is only in builds that know the site's origin (SITE_URL).
    if (result.includes('property="og:url"')) {
      result = replaceMeta(result, 'property', 'og:url', head.sharedUrl ?? head.url);
    }
    result = result.replace('</head>', () => `  <link rel="canonical" href="${url}" />\n  </head>`);
  }
  // Like og:url, only in builds that know the site's origin.
  if (head.picture && result.includes('property="og:image"')) {
    result = replaceMeta(result, 'property', 'og:image', head.picture.url);
    result = replaceMeta(result, 'name', 'twitter:image', head.picture.url);
    result = replaceMeta(result, 'property', 'og:image:alt', head.picture.alt);
  }
  return result;
}
