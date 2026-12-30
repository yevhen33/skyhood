import indexHtml from '../index.html?raw';
import { absoluteHeadTags } from '../src/config/seo';
import { makeForecastResponse } from '../src/test/fixtures';
import { cityText, GET, placeLabel } from './city-preview';

const LVIV = { id: 702550, name: 'Lviv', country: 'Ukraine', admin1: 'Lviv Oblast' };

const noWeather = () => new Response('Unavailable', { status: 502 });

function mockFetch(
  geocoder: () => Response | Promise<Response>,
  page = indexHtml,
  own: (url: URL) => Response = noWeather
) {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname === '/app.html') return new Response(page);
    if (url.pathname.startsWith('/api/') || url.hostname === 'api.open-meteo.com') return own(url);
    return geocoder();
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function preview(id: string, query = ''): Promise<Response> {
  return GET(new Request(`https://weather.example/api/city-preview?id=${id}${query}`));
}

function ogTitle(html: string): string | undefined {
  return /<meta\s+property="og:title"\s+content="([^"]*)"/.exec(html)?.[1];
}

const weather = () => Response.json({ ...makeForecastResponse(), utc_offset_seconds: 7200 });

describe('city preview function', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-15T08:00:00Z'), toFake: ['Date'] });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    ['', /<p>\w+, \w+ \d+, \d\d:\d\d local time: -?\d+°C, /, /<p>Lviv tomorrow: /, 'Highest, °C'],
    ['&lang=uk', /, \d\d:\d\d за місцевим часом: /, /завтра: /, 'Максимум, °C'],
    ['&lang=ru', /, \d\d:\d\d по местному времени: /, /завтра: /, 'Максимум, °C']
  ])('tells the weather in words and in a table (%s)', async (query, now, tomorrow, column) => {
    mockFetch(() => Response.json(LVIV), indexHtml, weather);
    const html = await (await preview('702550', query)).text();
    expect(html).toMatch(now);
    expect(html).toMatch(tomorrow);
    expect(html).toContain(`<th>${column}</th>`);
    // As many days as the fixture has.
    expect(html.match(/<tr><td>/g)).toHaveLength(3);
    expect(html).toContain('<a href="https://open-meteo.com/">');
    expect(html).not.toMatch(/undefined|null|NaN/);
  });

  it('asks for few enough values to count as one request, and forgets them at midnight', async () => {
    // 21:30 in Lviv.
    vi.setSystemTime(new Date('2026-12-15T19:30:00Z'));
    const fetchMock = mockFetch(() => Response.json(LVIV), indexHtml, weather);
    const response = await preview('702550');
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=9000,');
    const asked = fetchMock.mock.calls
      .map(([input]) => new URL(String(input)))
      .filter(({ hostname }) => hostname === 'api.open-meteo.com');
    expect(asked).toHaveLength(1);
    const variables = ['current', 'daily', 'hourly'].flatMap(
      name => asked[0]?.searchParams.get(name)?.split(',') ?? []
    );
    expect(variables.length).toBeLessThanOrEqual(10);
  });

  it('links to the cities nearby', async () => {
    mockFetch(() => Response.json(LVIV), indexHtml, weather);
    const html = await (await preview('702550', '&lang=ru')).text();
    expect(html).toMatch(/<h2>Города рядом<\/h2><ul><li><a href="\/ru\/search\/\d+">/);
  });

  it('is there without the weather, and asks for it again soon', async () => {
    mockFetch(() => Response.json(LVIV));
    const response = await preview('702550');
    expect(response.status).toBe(200);
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=300,');
    expect(await response.text()).toContain('<h1>Weather in Lviv, Ukraine</h1>');
  });

  it('does not ask for the weather of a city that is not listed', async () => {
    const fetchMock = mockFetch(() => Response.json({ name: 'Village' }), indexHtml, weather);
    const response = await preview('1');
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=604800');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  const event = {
    id: 'e',
    isMajor: true,
    time: '2026-12-15T10:20:00Z',
    latitude: 1,
    longitude: 1,
    url: 'https://source.example/e?a=1&b=2'
  };
  const news = {
    updatedAt: '2026-12-15T12:00:00.000Z',
    events: [
      { ...event, type: 'earthquake', magnitude: 7.1, place: '10 km W of <Town>' },
      { ...event, type: 'flood', countries: ['FR'] },
      { ...event, type: 'storm', name: 'Ada', maxWind: 50 }
    ],
    enso: { phase: 'laNina', stage: 'watch', issued: '2026-12-10', url: 'https://noaa.example/' },
    droughts: [{ id: 'd', countries: ['ES'], since: '2026-10-01', url: 'https://gdacs.example/' }],
    unavailable: []
  };

  it('tells the news', async () => {
    mockFetch(noWeather, indexHtml, () =>
      Response.json(news, { headers: { 'X-Fresh-For': '900' } })
    );
    const response = await GET(
      new Request('https://weather.example/api/city-preview?page=news&lang=en')
    );
    const html = await response.text();
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=900,');
    expect(html).toContain('<title>World news: earthquakes, storms, wildfires · Skyhood</title>');
    expect(html).toContain('<link rel="canonical" href="https://weather.example/news" />');
    expect(html).toContain(
      '<a href="https://source.example/e?a=1&amp;b=2">Earthquake, magnitude 7.1</a>: 10 km W of &lt;Town&gt;, December 15 at 10:20 UTC'
    );
    expect(html).toContain('Flood</a>: France, since December 15');
    expect(html).toContain('La Niña may develop');
    expect(html).toContain('>Spain</a>');
    expect(html).toContain('CC BY 4.0');
    expect(html).not.toMatch(/missing|No major events/);
  });

  it('tells the news of the sections in the language of the page', async () => {
    const names = { en: 'Updates', uk: 'Оновлення', ru: 'Обновления' };
    const added = {
      sections: [{ slug: 'app', names }],
      posts: [
        {
          id: 1,
          section: 'app',
          time: '2026-12-15T10:00:00Z',
          titles: { en: 'Forum', uk: 'Форум', ru: 'Форум <открыт>' },
          bodies: { en: 'Text', uk: 'Текст', ru: 'Текст' },
          url: 'https://skyhood.app/forum'
        }
      ],
      headlines: [
        {
          section: 'app',
          source: 'Example',
          title: 'Snow <b>',
          url: 'https://example.com/a',
          time: '2026-12-15T10:00:00Z'
        }
      ]
    };
    mockFetch(noWeather, indexHtml, () => Response.json({ ...news, ...added }));
    const response = await GET(
      new Request('https://weather.example/api/city-preview?page=news&lang=ru')
    );
    const html = await response.text();
    expect(html).toContain('<h2>Обновления</h2><ul><li><h3>Форум &lt;открыт&gt;</h3><p>Текст ');
    expect(html).toContain(
      '<a href="https://example.com/a">Snow &lt;b&gt;</a>: Example, 15 декабря'
    );
  });

  it.each([
    [['gdacs'], 'Some events are missing. Some floods, wildfires', 'No major events'],
    [[], 'No major events right now.', 'Some events are missing']
  ])('tells an incomplete list from a quiet week (%j)', async (unavailable, said, notSaid) => {
    mockFetch(noWeather, indexHtml, () => Response.json({ ...news, events: [], unavailable }));
    const response = await GET(
      new Request('https://weather.example/api/city-preview?page=news&lang=en')
    );
    const html = await response.text();
    expect(html).toContain(said);
    expect(html).not.toContain(notSaid);
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=120,');
  });

  it('says what the news page is about when the news fails', async () => {
    mockFetch(noWeather);
    const response = await GET(
      new Request('https://weather.example/api/city-preview?page=news&lang=ru')
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=300,');
    const html = await response.text();
    expect(html).toContain('<h1>Новости мира</h1>');
    expect(html).toContain('Источники сейчас не отвечают');
  });

  it('labels places with their country', () => {
    expect(placeLabel({ name: 'Lviv', country: 'Ukraine' })).toBe('Lviv, Ukraine');
    expect(placeLabel({ name: 'Singapore', country: 'Singapore' })).toBe('Singapore');
    expect(placeLabel({ name: 'Somewhere' })).toBe('Somewhere');
  });

  it('returns the app shell with the city in the title, Open Graph tags and canonical URL', async () => {
    const fetchMock = mockFetch(() => Response.json(LVIV), indexHtml, weather);

    const response = await preview('702550');
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('Cache-Control')).toContain('s-maxage=14400');
    // vercel.json's no-cache rule matches /search/:id too, so the CDN needs its own header.
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toBe(
      'max-age=14400, stale-while-revalidate=0'
    );
    expect(ogTitle(html)).toBe('Lviv weather: tomorrow and 14-day forecast · Skyhood');
    expect(html).toContain('<title>Lviv weather: tomorrow and 14-day forecast · Skyhood</title>');
    expect(html).toContain('<link rel="canonical" href="https://weather.example/search/702550" />');
    const breadcrumb = JSON.parse(
      (html.match(/application\/ld\+json">(\{"@context"[^]*?BreadcrumbList[^]*?\})<\/script>/) ??
        [])[1] ?? 'null'
    ) as { itemListElement: { position: number; name: string; item: string }[] };
    expect(breadcrumb.itemListElement.map(i => [i.position, i.name, i.item])).toEqual([
      [1, 'Skyhood', 'https://weather.example/'],
      [2, 'Lviv, Ukraine', 'https://weather.example/search/702550']
    ]);
    expect(html).toContain('<div id="root"><main data-bot-text><h1>Weather in Lviv, Ukraine</h1>');
    expect(html).not.toContain('<noscript>');

    const geocoderUrl = new URL(String(fetchMock.mock.calls[1]?.[0]));
    expect(geocoderUrl.origin + geocoderUrl.pathname).toBe(
      'https://geocoding-api.open-meteo.com/v1/get'
    );
    expect(geocoderUrl.searchParams.get('id')).toBe('702550');
  });

  it('answers in the language of the link', async () => {
    const built = indexHtml.replace(
      '<!-- seo:absolute-tags -->',
      absoluteHeadTags('https://weather.example')
    );
    const fetchMock = mockFetch(() => Response.json({ name: 'Львів', country: 'Україна' }), built);

    const html = await (await preview('702550', '&lang=uk')).text();

    expect(new URL(String(fetchMock.mock.calls[1]?.[0])).searchParams.get('language')).toBe('uk');
    expect(ogTitle(html)).toBe('Львів: погода на завтра і 14 днів · Skyhood');
    const picture = 'https://weather.example/api/share-picture?id=702550&amp;lang=uk';
    expect(html).toContain(`property="og:image" content="${picture}"`);
    expect(html).toContain(`name="twitter:image" content="${picture}"`);
    expect(html).toContain('content="https://weather.example/uk/search/702550"');
    expect(html).toContain(
      '<link rel="canonical" href="https://weather.example/uk/search/702550" />'
    );
    expect(html).toContain(
      '<link rel="alternate" hreflang="ru" href="https://weather.example/ru/search/702550" />'
    );
    expect(html).toContain('<html lang="uk">');
    expect(html).toContain('<h1>Погода: Львів, Україна</h1>');
    expect(html).toContain('<a href="/uk/search">Погода в інших містах</a>');
  });

  it('describes the city in the page for bots that run no JS', () => {
    const text = cityText(
      {
        name: 'Lviv',
        country: 'Ukraine',
        region: 'Lviv <Oblast>',
        timezone: 'Europe/Kyiv',
        population: 717273
      },
      'en'
    );
    expect(text).toContain('<h1>Weather in Lviv, Ukraine</h1>');
    expect(text).toContain('<li>Region: Lviv &lt;Oblast&gt;</li>');
    expect(text).toContain('<li>Population: 717,273</li>');
    expect(text).toContain('<li>Time zone: Europe/Kyiv</li>');
    expect(cityText({ name: 'Monaco' }, 'en')).not.toContain('<ul>');
  });

  it('answers 404 with the generic preview for unknown ids and bad input', async () => {
    const generic = ogTitle(indexHtml);

    mockFetch(() => new Response('{"error":true}', { status: 400 }));
    const unknown = await preview('999999999');
    expect(unknown.status).toBe(404);
    expect(ogTitle(await unknown.text())).toBe(generic);

    const fetchMock = mockFetch(() => Response.json(LVIV));
    const bad = await preview('1;DROP');
    expect(bad.status).toBe(404);
    expect(ogTitle(await bad.text())).toBe(generic);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not call a city unknown when the geocoder fails', async () => {
    const generic = ogTitle(indexHtml);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    for (const answer of [
      () => Response.json({ unexpected: 'shape' }),
      () => new Response('{"error":true}', { status: 429 })
    ]) {
      mockFetch(answer);
      const response = await preview('702550');
      expect(response.status).toBe(200);
      expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=60,');
      expect(ogTitle(await response.text())).toBe(generic);
    }

    mockFetch(() => Promise.reject(new DOMException('timed out', 'TimeoutError')));
    const failed = await preview('702550');
    expect(ogTitle(await failed.text())).toBe(generic);
    expect(failed.headers.get('Cache-Control')).toContain('s-maxage=60');
    expect(log).toHaveBeenCalledWith(
      'City preview lookup failed',
      '702550',
      expect.any(DOMException)
    );
  });

  it('answers 503, kept by nobody, when its own page fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('fetch failed')))
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await preview('702550');
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it.each([404, 500])('does not tell search engines that a city is gone on a %i', async status => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Error', { status }))
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await preview('702550');
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('escapes place names from the API', async () => {
    mockFetch(() => Response.json({ name: '<img src=x onerror=alert(1)>', country: 'X' }));
    const html = await (await preview('1')).text();
    expect(html).not.toContain('<img src=x');
    expect(ogTitle(html)).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
});
