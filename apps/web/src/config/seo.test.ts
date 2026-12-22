import indexHtml from '../../index.html?raw';
import vercelConfig from '../../vercel.json';
import { POPULAR_ELSEWHERE, POPULAR_IN_UKRAINE } from '../components/SearchBox/popularCities';
import { LISTED_CITIES } from './cities';
import { STATIC_PAGES } from './pageHead';
import {
  absoluteHeadTags,
  PRERENDERED_PATHS,
  resolveSiteUrl,
  sharedHomeFile,
  sharedHomePages,
  robotsTxt,
  sitemapXml,
  staticPageFile,
  staticPages
} from './seo';

describe('resolveSiteUrl', () => {
  it('prefers SITE_URL and normalises it to an origin', () => {
    expect(
      resolveSiteUrl({
        SITE_URL: 'https://weather.example/',
        VERCEL_PROJECT_PRODUCTION_URL: 'x.vercel.app'
      })
    ).toBe('https://weather.example');
  });

  it("falls back to Vercel's production domain", () => {
    expect(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'weather.vercel.app' })).toBe(
      'https://weather.vercel.app'
    );
  });

  it('is undefined without either, and rejects non-http URLs', () => {
    expect(resolveSiteUrl({})).toBeUndefined();
    expect(() => resolveSiteUrl({ SITE_URL: 'ftp://weather.example' })).toThrow(/http/);
  });
});

describe('robots.txt', () => {
  it('always has a valid group, and a sitemap when the site URL is known', () => {
    expect(robotsTxt(undefined)).toBe('User-agent: *\nAllow: /\n');
    expect(robotsTxt('https://weather.example')).toContain(
      'Sitemap: https://weather.example/sitemap.xml'
    );
  });
});

describe('sitemap.xml and absolute tags', () => {
  it('lists the indexable routes with absolute URLs', () => {
    const xml = sitemapXml('https://weather.example');
    expect(xml).toContain('<loc>https://weather.example/</loc>');
    expect(xml).toContain('<loc>https://weather.example/search</loc>');
    expect(xml).toContain('<loc>https://weather.example/search/703448</loc>');
  });

  it('points og:image and og:url at the site', () => {
    const tags = absoluteHeadTags('https://weather.example');
    expect(tags).toContain('property="og:image" content="https://weather.example/og-image.jpg"');
    expect(tags).toContain('property="og:url" content="https://weather.example/"');
  });
});

describe('listed cities', () => {
  it('are different places and include the popular ones', () => {
    const ids = LISTED_CITIES.map(([id]) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { id, names } of [...POPULAR_IN_UKRAINE, ...POPULAR_ELSEWHERE]) {
      expect(LISTED_CITIES).toContainEqual([id, names.en]);
    }
  });

  it('are linked in the HTML of the search page only', () => {
    for (const { fileName, source } of staticPages(indexHtml, undefined)) {
      expect(source.includes('<a href="/search/703448">Weather in Kyiv</a>')).toBe(
        fileName === 'search.html'
      );
    }
  });
});

describe('prerendered static pages', () => {
  it('emits one HTML file per static route except "/" with its own head tags', () => {
    const pages = staticPages(indexHtml, 'https://weather.example');
    expect(pages.map(page => page.fileName)).toEqual([
      'search.html',
      'news.html',
      'about.html',
      'privacy.html',
      'terms.html'
    ]);
    const about = pages.find(page => page.fileName === 'about.html')?.source ?? '';
    expect(about).toContain('<title>About · Skyhood</title>');
    expect(about).toContain(STATIC_PAGES['/about'].description);
    expect(about).toContain('<link rel="canonical" href="https://weather.example/about" />');
  });

  it('omits canonical URLs when the site origin is unknown', () => {
    for (const page of staticPages(indexHtml, undefined)) {
      expect(page.source).not.toContain('rel="canonical"');
    }
  });

  it('has a vercel.json rewrite for each prerendered route, before the SPA fallback', () => {
    const rewrites = vercelConfig.rewrites;
    const fallback = rewrites.findIndex(rewrite => rewrite.destination === '/index.html');
    for (const path of PRERENDERED_PATHS) {
      const index = rewrites.findIndex(
        rewrite => rewrite.source === path && rewrite.destination === `/${staticPageFile(path)}`
      );
      expect(index, path).toBeGreaterThanOrEqual(0);
      expect(index, path).toBeLessThan(fallback);
    }
  });
});

describe('city preview rewrite (vercel.json)', () => {
  const rewrite = vercelConfig.rewrites.find(
    rewrite => rewrite.destination === '/api/city-preview?id=:id'
  );
  const userAgent = new RegExp(`^${rewrite?.has?.[0]?.value ?? 'never'}$`);

  it('sends link-preview bots to the city preview function', () => {
    expect(rewrite?.source).toBe('/search/:id(\\d+)');
    for (const bot of [
      'TelegramBot (like TwitterBot)',
      'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
      'Twitterbot/1.0',
      'WhatsApp/2.23.20.0',
      'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
      'LinkedInBot/1.0 (compatible; Mozilla/5.0)',
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
    ]) {
      expect(userAgent.test(bot), bot).toBe(true);
    }
  });

  it('keeps people on the static app', () => {
    for (const browser of [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
      'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0'
    ]) {
      expect(userAgent.test(browser), browser).toBe(false);
    }
  });

  it('comes before the SPA fallback, which leaves /api alone', () => {
    const rewrites = vercelConfig.rewrites;
    const fallback = rewrites.findIndex(item => item.destination === '/index.html');
    expect(rewrites.indexOf(rewrite as (typeof rewrites)[number])).toBeLessThan(fallback);
    expect(rewrites[fallback]?.source).toBe('/((?!assets/|sky/|api/).*)');
  });
});

describe('shared links to the home page', () => {
  const built = indexHtml.replace(
    '<!-- seo:absolute-tags -->',
    absoluteHeadTags('https://weather.example')
  );

  it.each(sharedHomePages(built, 'https://weather.example').map(page => [page.fileName, page]))(
    '%s has the picture and the texts in its language',
    (fileName, { source }) => {
      const language = fileName.split('.')[1];
      expect(source).toContain(
        `property="og:image" content="https://weather.example/og-image.${language}.jpg"`
      );
      expect(source).toContain(`property="og:url" content="https://weather.example/${language}"`);
      expect(source).toContain('<link rel="canonical" href="https://weather.example/" />');
      expect(source).toMatch(/property="og:title" content="Погода там/);
    }
  );

  it('are served by vercel.json, and built without a known site too', () => {
    for (const language of ['uk', 'ru'] as const) {
      expect(vercelConfig.rewrites).toContainEqual({
        source: `/${language}`,
        destination: `/${sharedHomeFile(language)}`
      });
    }
    expect(sharedHomePages(indexHtml, undefined)).toHaveLength(2);
  });
});
