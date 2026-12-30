import indexHtml from '../../index.html?raw';
import vercelConfig from '../../vercel.json';
import { POPULAR_ELSEWHERE, POPULAR_IN_UKRAINE } from '../components/SearchBox/popularCities';
import { LISTED_CITIES } from './cities';
import type { Language } from '../i18n/languages';
import { localizedPath } from './languagePaths';
import { STATIC_PAGES } from './pageHead';
import {
  absoluteHeadTags,
  botPages,
  homePage,
  PRERENDERED_PAGES,
  resolveSiteUrl,
  robotsTxt,
  siteStructuredData,
  sitemapXml,
  staticPageFile,
  staticPages
} from './seo';

type JsonLdNode = Record<string, unknown>;

/** The nodes of the <script type="application/ld+json"> @graph block. */
function parseGraph(script: string): JsonLdNode[] {
  // Slice out the wrapper by position, not a tag regex, so nothing depends on tag casing.
  const json = script.slice(script.indexOf('>') + 1, script.lastIndexOf('</script>'));
  // A "<" must never appear unescaped: it would end the script tag early.
  expect(json).not.toMatch(/<(?!\\)/);
  return (JSON.parse(json) as { '@graph': JsonLdNode[] })['@graph'];
}

describe('siteStructuredData', () => {
  const data = parseGraph(siteStructuredData('https://weather.example'));
  const byType = (type: string) => data.find(node => node['@type'] === type);

  it('describes the site and the free weather app, with absolute URLs', () => {
    expect(data.map(node => node['@type'])).toEqual(['WebSite', 'WebApplication']);
    expect(byType('WebSite')).toMatchObject({
      name: 'Skyhood',
      url: 'https://weather.example/',
      inLanguage: ['en', 'uk', 'ru']
    });
    const app = byType('WebApplication') as JsonLdNode;
    expect(app).toMatchObject({
      name: 'Skyhood',
      url: 'https://weather.example/',
      applicationCategory: 'WeatherApplication',
      isAccessibleForFree: true,
      offers: { price: '0', priceCurrency: 'USD' }
    });
    expect(String(app.description).length).toBeGreaterThan(0);
  });
});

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

  it('lists every language of a page, each with links to all of them', () => {
    const xml = new DOMParser().parseFromString(
      sitemapXml('https://weather.example'),
      'application/xml'
    );
    expect(xml.querySelector('parsererror')).toBeNull();
    const kyiv = [...xml.querySelectorAll('url')].filter(url =>
      url.querySelector('loc')?.textContent?.endsWith('/search/703448')
    );
    expect(kyiv.map(url => url.querySelector('loc')?.textContent)).toEqual([
      'https://weather.example/search/703448',
      'https://weather.example/uk/search/703448',
      'https://weather.example/ru/search/703448'
    ]);
    for (const url of kyiv) {
      expect(
        [...url.children]
          .slice(1)
          .map(link => [link.getAttribute('hreflang'), link.getAttribute('href')])
      ).toEqual([
        ['en', 'https://weather.example/search/703448'],
        ['uk', 'https://weather.example/uk/search/703448'],
        ['ru', 'https://weather.example/ru/search/703448'],
        ['x-default', 'https://weather.example/search/703448']
      ]);
    }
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
      const city = LISTED_CITIES.find(([listedId]) => listedId === id);
      expect(city?.slice(0, 4)).toEqual([id, names.en, names.uk, names.ru]);
    }
  });

  it('are linked in the HTML of the search pages only, in their language', () => {
    const links = {
      'search.html': '<a href="/search/703448">Weather in Kyiv</a>',
      'search.uk.html': '<a href="/uk/search/703448">Погода: Київ</a>',
      'search.ru.html': '<a href="/ru/search/703448">Погода: Киев</a>'
    };
    for (const { fileName, source } of staticPages(indexHtml, undefined)) {
      for (const [file, link] of Object.entries(links)) {
        expect(source.includes(link), `${file} in ${fileName}`).toBe(fileName === file);
      }
    }
  });
});

describe('prerendered static pages', () => {
  const built = indexHtml.replace(
    '<!-- seo:absolute-tags -->',
    absoluteHeadTags('https://weather.example')
  );
  const pages = staticPages(built, 'https://weather.example');
  const page = (fileName: string) => pages.find(item => item.fileName === fileName)?.source ?? '';

  it('has every static route in every language, except the English "/"', () => {
    const names = ['search', 'news', 'about', 'privacy', 'terms'];
    expect(pages.map(item => item.fileName)).toEqual([
      ...names.map(name => `${name}.html`),
      ...['home', ...names].map(name => `${name}.uk.html`),
      ...['home', ...names].map(name => `${name}.ru.html`)
    ]);
  });

  it('has its own head tags', () => {
    expect(page('about.html')).toContain('<title>About · Skyhood</title>');
    expect(page('about.html')).toContain(STATIC_PAGES['/about'].description);
    expect(page('about.html')).toContain('<html lang="en">');
    expect(page('about.html')).toContain(
      '<link rel="canonical" href="https://weather.example/about" />'
    );
  });

  it.each([
    ['uk', 'Про проєкт'],
    ['ru', 'О проекте']
  ])('has head tags in %s', (language, title) => {
    const about = page(`about.${language}.html`);
    expect(about).toContain(`<html lang="${language}">`);
    expect(about).toContain(`<title>${title} · Skyhood</title>`);
    expect(about).toContain(
      `<link rel="canonical" href="https://weather.example/${language}/about" />`
    );
    expect(about).toContain(
      `property="og:url" content="https://weather.example/${language}/about"`
    );
    expect(about).toContain(
      `property="og:image" content="https://weather.example/og-image.${language}.jpg"`
    );
    const home = page(`home.${language}.html`);
    expect(home).toContain(`<link rel="canonical" href="https://weather.example/${language}" />`);
    expect(home).toMatch(/property="og:title" content="Погода/);
  });

  it('links to its translations', () => {
    for (const fileName of ['about.html', 'about.uk.html', 'about.ru.html']) {
      for (const [hreflang, path] of [
        ['en', '/about'],
        ['uk', '/uk/about'],
        ['ru', '/ru/about'],
        ['x-default', '/about']
      ]) {
        expect(page(fileName)).toContain(
          `<link rel="alternate" hreflang="${hreflang}" href="https://weather.example${path}" />`
        );
      }
    }
  });

  it('omits addresses when the site origin is unknown', () => {
    for (const { source } of staticPages(indexHtml, undefined)) {
      expect(source).not.toContain('rel="canonical"');
      expect(source).not.toContain('hreflang');
    }
  });

  it('has a vercel.json rewrite for each page, before the SPA fallback', () => {
    const rewrites = vercelConfig.rewrites;
    const fallback = rewrites.findIndex(rewrite => rewrite.destination === '/app.html');
    for (const item of PRERENDERED_PAGES) {
      const source = localizedPath(item.path, item.language);
      const index = rewrites.findIndex(
        rewrite => rewrite.source === source && rewrite.destination === `/${staticPageFile(item)}`
      );
      expect(index, source).toBeGreaterThanOrEqual(0);
      expect(index, source).toBeLessThan(fallback);
    }
  });
});

describe('the home page', () => {
  it('has a head of its own, unlike the shell that answers for every address', () => {
    const html = homePage(
      indexHtml.replace('<!-- seo:absolute-tags -->', absoluteHeadTags('https://weather.example')),
      'https://weather.example'
    );
    expect(html).toContain('<title>Weather now, tomorrow and for 14 days · Skyhood</title>');
    expect(html).toContain('<link rel="canonical" href="https://weather.example/" />');
    expect(html).toContain('hreflang="uk" href="https://weather.example/uk"');
    expect(html).toContain('<div id="root"></div>');
  });

  it('is found at the code of the country and at the default language too', () => {
    expect(vercelConfig.redirects).toContainEqual({
      source: '/en/:path*',
      destination: '/:path*',
      permanent: true
    });
    expect(vercelConfig.redirects).toContainEqual({
      source: '/ua/:path*',
      destination: '/uk/:path*',
      permanent: true
    });
  });
});

describe('pages for bots', () => {
  const pages = (hasAccounts: boolean, hasForum = false) =>
    botPages(indexHtml, 'https://weather.example', { hasAccounts, hasForum });
  const text = (fileName: string, hasAccounts = true) =>
    pages(hasAccounts).find(item => item.fileName === fileName)?.source ?? '';

  it('name the forum only where it is open', () => {
    const home = (hasForum: boolean) =>
      pages(true, hasForum).find(({ fileName }) => fileName === 'bots/home.uk.html')?.source;
    expect(home(true)).toContain('<a href="/uk/forum">');
    expect(home(false)).not.toContain('/forum');
    expect(robotsTxt('https://weather.example', true)).toContain('/forum-sitemap.xml');
    expect(robotsTxt('https://weather.example')).not.toContain('forum');
  });

  it('have their text where the app would be', () => {
    for (const { fileName, source } of pages(true)) {
      expect(source, fileName).toMatch(/<div id="root"><main data-bot-text><h1>.+<\/main><\/div>/);
      expect(source, fileName).not.toContain('<noscript>');
      expect(source, fileName).toContain('rel="canonical"');
    }
    expect(text('bots/about.ru.html')).toContain('<h3>Насколько точен прогноз?</h3>');
    expect(text('bots/search.html')).toContain('<a href="/search/703448">Weather in Kyiv</a>');
    expect(text('bots/home.uk.html')).toContain('<a href="/uk/news">');
  });

  it('speak of the account only where there is one', () => {
    expect(text('bots/about.html')).toContain('Chat with friends');
    expect(text('bots/about.html', false)).not.toMatch(/chat|Your account/i);
  });

  it('are reached by bots before the pages of people', () => {
    const { rewrites } = vercelConfig;
    for (const { fileName } of pages(true)) {
      const [, name = '', language] = /^bots\/(\w+)(?:\.(\w+))?\.html$/.exec(fileName) ?? [];
      const path = localizedPath(
        name === 'home' ? '/' : `/${name}`,
        (language ?? 'en') as Language
      );
      const first = rewrites.find(({ source }) =>
        new RegExp(`^${source.replace(/:\w+\(([^)]+)\)/g, '(?:$1)')}$`).test(path)
      );
      const destination = first?.destination
        .replace(':page', name)
        .replace(':lang', language ?? '');
      expect(destination, path).toBe(`/${fileName}`);
      expect(first?.has, path).toEqual(
        rewrites.find(item => item.destination === '/api/city-preview?id=:id')?.has
      );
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
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0)',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0)',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; MistralAI-User/1.0)',
      'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
      'LinkedInBot/1.0 (compatible; Mozilla/5.0)',
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
    ]) {
      expect(userAgent.test(bot), bot).toBe(true);
    }
  });

  it('treats the addresses with a language the same way', () => {
    const localized = vercelConfig.rewrites.find(
      item => item.destination === '/api/city-preview?id=:id&lang=:lang'
    );
    expect(localized?.source).toBe('/:lang(uk|ru)/search/:id(\\d+)');
    expect(localized?.has).toEqual(rewrite?.has);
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
    const fallback = rewrites.findIndex(item => item.destination === '/app.html');
    expect(rewrites.indexOf(rewrite as (typeof rewrites)[number])).toBeLessThan(fallback);
    expect(rewrites[fallback]?.source).toBe('/((?!assets/|sky/|api/).*)');
  });
});
