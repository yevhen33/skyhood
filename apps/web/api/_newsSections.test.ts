import { loadSectionNews, parseFeed } from './_newsSections';

const NOW = Date.parse('2026-12-30T12:00:00Z');

const item = (title: string, link: string, date = 'Tue, 29 Dec 2026 10:00:00 GMT') =>
  `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate></item>`;
const rss = (...items: string[]) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>Site</title>${items.join('')}</channel></rss>`;

describe('parseFeed', () => {
  it('reads RSS', () => {
    expect(
      parseFeed(
        rss(
          item('<![CDATA[Snow & <b>ice</b>]]>', 'https://example.com/a'),
          item('Wind &amp;amp; rain &#8212; &quot;soon&quot;', 'http://example.com/b?x=1&amp;y=2')
        ),
        NOW
      )
    ).toEqual([
      { title: 'Snow & ice', url: 'https://example.com/a', time: '2026-12-29T10:00:00.000Z' },
      {
        title: 'Wind & rain — "soon"',
        url: 'https://example.com/b?x=1&y=2',
        time: '2026-12-29T10:00:00.000Z'
      }
    ]);
  });

  it('reads Atom', () => {
    const xml = `<feed xmlns="http://www.w3.org/2005/Atom"><title>Site</title><entry>
      <title type="html">Storm</title>
      <link rel="self" href="https://example.com/self"/>
      <link rel="alternate" href="https://example.com/storm"/>
      <updated>2026-12-28T10:00:00+02:00</updated></entry></feed>`;
    expect(parseFeed(xml, NOW)).toEqual([
      { title: 'Storm', url: 'https://example.com/storm', time: '2026-12-28T08:00:00.000Z' }
    ]);
  });

  it('leaves out what is old, undated, untitled or leads nowhere safe', () => {
    expect(
      parseFeed(
        rss(
          item('Old', 'https://example.com/a', 'Tue, 01 Sep 2026 10:00:00 GMT'),
          item('Future', 'https://example.com/a', 'Tue, 01 Sep 2027 10:00:00 GMT'),
          item('Undated', 'https://example.com/a', 'soon'),
          item(' ', 'https://example.com/a'),
          item('Script', 'javascript:alert(1)'),
          item('Relative', '/a')
        ),
        NOW
      )
    ).toEqual([]);
  });

  it('keeps the five newest', () => {
    const items = Array.from({ length: 9 }, (_, index) =>
      item(`n${index}`, 'https://example.com/a', `Tue, 29 Dec 2026 1${index}:00:00 GMT`)
    );
    expect(parseFeed(rss(...items), NOW).map(({ title }) => title)).toEqual([
      'n8',
      'n7',
      'n6',
      'n5',
      'n4'
    ]);
  });

  it('keeps signs that are not tags, and what follows a Turkish letter', () => {
    const items = [
      item('Below &amp;lt; 0 and above &amp;gt; 100', 'https://example.com/a'),
      item('Below &lt; 0 and above &gt; 100', 'https://example.com/a'),
      item('İİİstanbul', 'https://example.com/a')
    ];
    expect(parseFeed(rss(...items), NOW).map(({ title }) => title)).toEqual([
      'Below < 0 and above > 100',
      'Below < 0 and above > 100',
      'İİİstanbul'
    ]);
  });

  it('knows the zones of RSS, and says when it can read no date', () => {
    const at = (date: string) => parseFeed(rss(item('a', 'https://example.com/a', date)), NOW);
    expect(at('Tue, 29 Dec 2026 10:00:00 CET')[0]?.time).toBe('2026-12-29T09:00:00.000Z');
    expect(() => at('29 декабря')).toThrow('No readable dates');
  });

  it('refuses a page that is not a feed', () => {
    expect(() => parseFeed('<!doctype html><html></html>', NOW)).toThrow('Not a feed');
  });

  it('stays quick with a broken feed', () => {
    const started = performance.now();
    expect(() => parseFeed(`<rss>${'<item><title '.repeat(100_000)}`, NOW)).toThrow(
      'No readable dates'
    );
    expect(() => parseFeed(`<rss><item>${'<title>'.repeat(100_000)}`, NOW)).toThrow(
      'No readable dates'
    );
    expect(() => parseFeed(`<rss><item>${'<link '.repeat(100_000)}`, NOW)).toThrow(
      'No readable dates'
    );
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe('loadSectionNews', () => {
  const names = (name: string) => ({ en: name, uk: name, ru: name });
  const database = {
    sections: [
      { slug: 'app', names: names('App') },
      { slug: 'world', names: names('World') },
      { slug: 'empty', names: names('Empty') }
    ],
    posts: [
      {
        id: 1,
        section: 'app',
        time: '2026-12-29T10:00:00+00:00',
        titles: names('Forum'),
        bodies: names('Opened'),
        url: null
      }
    ]
  };
  const feeds = [
    { id: 7, section: 'world', name: 'Example', url: 'https://example.com/rss' },
    { id: 8, section: 'world', name: 'Silent', url: 'https://silent.example/rss' }
  ];

  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('joins the own news with the feeds that answer', async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      if (url.endsWith('/rpc/public_news')) return Response.json(database);
      if (url.endsWith('/rpc/news_feeds_to_read')) return Response.json(feeds);
      if (url.includes('silent')) return new Response('', { status: 500 });
      return new Response(rss(item('Snow', 'https://example.com/a')));
    });
    vi.stubGlobal('fetch', fetchMock);
    expect((await loadSectionNews(NOW)).news).toEqual({
      sections: database.sections.slice(0, 2),
      posts: database.posts,
      headlines: [
        {
          section: 'world',
          source: 'Example',
          title: 'Snow',
          url: 'https://example.com/a',
          time: '2026-12-29T10:00:00.000Z'
        }
      ],
      brokenFeeds: [8]
    });
    expect(
      fetchMock.mock.calls.find(([url]) => url === 'https://example.com/rss')?.[1]
    ).toMatchObject({ redirect: 'error' });
  });

  it('reads no more than the limit, in the charset of the site', async () => {
    const answer = (body: BodyInit, type = 'application/xml') =>
      vi.stubGlobal('fetch', (url: string) =>
        Promise.resolve(
          url.includes('/rpc/')
            ? Response.json(url.endsWith('public_news') ? database : feeds.slice(0, 1))
            : new Response(body, { headers: { 'Content-Type': type } })
        )
      );
    answer(rss(item('Snow', 'https://example.com/a')) + ' '.repeat(1_500_000));
    expect((await loadSectionNews(NOW)).news.brokenFeeds).toEqual([7]);

    // "Снег" in windows-1251.
    const [before = '', after = ''] = rss(item('|', 'https://example.com/a')).split('|');
    const bytes = new Uint8Array([
      ...new TextEncoder().encode(before),
      0xd1,
      0xed,
      0xe5,
      0xe3,
      ...new TextEncoder().encode(after)
    ]);
    answer(bytes, 'text/xml; charset=windows-1251');
    expect((await loadSectionNews(NOW)).news.headlines[0]?.title).toBe('Снег');
  });

  it('does not wait long for a silent site', async () => {
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      url.includes('/rpc/')
        ? Promise.resolve(Response.json(url.endsWith('public_news') ? database : feeds))
        : new Promise((_, reject) =>
            init?.signal?.addEventListener('abort', () => reject(new Error('Too late')))
          )
    );
    const started = performance.now();
    const { news } = await loadSectionNews(NOW);
    expect(performance.now() - started).toBeLessThan(2400);
    expect(news).toMatchObject({ posts: database.posts, brokenFeeds: [7, 8] });
  });

  it('asks for the addresses of feeds with the secret key only, and does without them', async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith('public_news') ? Response.json(database) : new Response('', { status: 500 })
    );
    vi.stubGlobal('fetch', fetchMock);
    const own = { posts: database.posts, headlines: [], brokenFeeds: [] };
    expect(await loadSectionNews(NOW)).toMatchObject({ news: own, isPartial: true });
    const keyFor = (name: string) =>
      fetchMock.mock.calls.find(([url]) => url.endsWith(name))?.[1]?.headers;
    expect(keyFor('news_feeds_to_read')).toMatchObject({ apikey: 'secret' });
    expect(keyFor('public_news')).toMatchObject({ apikey: 'publishable' });

    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    fetchMock.mockClear();
    expect(await loadSectionNews(NOW)).toMatchObject({ news: own, isPartial: false });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('keeps the address of a feed out of the log', async () => {
    const url = 'https://xn--a.com/rss?key=SECRET';
    vi.stubGlobal('fetch', async (address: string) => {
      if (address.endsWith('public_news')) return Response.json(database);
      if (address.includes('/rpc/')) return Response.json([{ ...feeds[0], url }]);
      throw new TypeError(`Failed to parse URL from ${address}`, { cause: { input: address } });
    });
    expect((await loadSectionNews(NOW)).news.brokenFeeds).toEqual([7]);
    const logged = vi.mocked(console.error).mock.calls;
    expect(logged).toEqual([[expect.stringContaining('News feed 7 (Example) failed')]]);
    expect(JSON.stringify(logged)).not.toContain('SECRET');
  });

  it('has nothing without a database', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    expect((await loadSectionNews(NOW)).news.sections).toEqual([]);
  });
});
