import indexHtml from '../index.html?raw';
import { GET } from './city-preview';

const ID = '11111111-1111-4111-8111-111111111111';
const AUTHOR = {
  author_id: null,
  username: null,
  display_name: 'Ann <b>',
  avatar: null,
  mine: false
};
const CONTENT = {
  created_at: '2026-12-28T10:00:00+00:00',
  edited_at: null,
  hidden: false,
  hearts: 2,
  hearted: false
};
const THREAD = {
  ...AUTHOR,
  ...CONTENT,
  id: ID,
  body: 'First part\n\nSecond </script><script>alert(1)</script>',
  topic: 'travel',
  title: 'Where to <go>',
  audience: 'everyone',
  place_id: 702550,
  place_name: 'Lviv',
  place_region: null,
  place_country: null,
  place_timezone: null,
  place_latitude: 49.8,
  place_longitude: 24,
  last_activity_at: '2026-12-29T10:00:00+00:00',
  replies: 1
};
const REPLY = {
  ...AUTHOR,
  ...CONTENT,
  display_name: null,
  id: 'r',
  body: 'To the sea',
  parent_id: null
};
const SECTIONS = [
  {
    slug: 'travel',
    name_en: 'Travel',
    name_uk: 'Подорожі',
    name_ru: 'Путешествия',
    closed: false,
    threads: 1
  },
  { slug: 'old', name_en: 'Old', name_uk: 'Старе', name_ru: 'Старое', closed: true, threads: 0 }
];

const ANSWERS: Record<string, () => Response> = {
  forum_feed: () => Response.json([THREAD]),
  forum_thread: () => Response.json([THREAD]),
  forum_replies: () => Response.json([REPLY]),
  forum_section_list: () => Response.json(SECTIONS),
  forum_sitemap: () => Response.json([{ id: ID, last_activity_at: THREAD.last_activity_at }])
};

function mockFetch(answers: Partial<typeof ANSWERS> = {}) {
  const fetchMock = vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.pathname === '/index.html') return new Response(indexHtml);
    const name = url.pathname.replace('/rest/v1/rpc/', '');
    const answer = { ...ANSWERS, ...answers }[name];
    if (!answer) throw new Error(`Unexpected request: ${url.href}`);
    return answer();
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const preview = (query: string) =>
  GET(new Request(`https://weather.example/api/city-preview?${query}`));

describe('the forum for bots', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    vi.stubEnv('VITE_FORUM_HIDDEN', '');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('lists the conversations with their sections', async () => {
    mockFetch();
    const response = await preview('page=forum&lang=uk');
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('<html lang="uk">');
    expect(html).toContain(`<a href="/uk/forum/${ID}">Where to &lt;go&gt;</a>`);
    expect(html).toContain('Подорожі');
    expect(html).not.toContain('Старе');
    expect(html).toContain('<link rel="canonical" href="https://weather.example/uk/forum" />');
  });

  it('shows a conversation as text and as structured data, and nothing of it as HTML', async () => {
    const fetchMock = mockFetch();
    const html = await (await preview(`page=forum&thread=${ID}`)).text();
    expect(html).toContain('<h1>Where to &lt;go&gt;</h1>');
    expect(html).toContain('<p>First part</p><p>Second &lt;/script&gt;');
    expect(html).toContain('Skyhood user');
    expect(html).toContain('<p>To the sea</p>');
    expect(html).toContain('<a href="/search/702550">Lviv</a>');
    expect(html).not.toContain('<script>alert(1)');
    const [, data = ''] =
      /<script type="application\/ld\+json">(\{[^<]*DiscussionForumPosting[^<]*)<\/script>/.exec(
        html
      ) ?? [];
    expect(JSON.parse(data)).toMatchObject({
      headline: 'Where to <go>',
      url: `https://weather.example/forum/${ID}`,
      author: { name: 'Ann <b>' },
      commentCount: 1,
      comment: [{ text: 'To the sea', author: { name: 'Skyhood user' } }]
    });
    // As a guest: the publishable key only.
    const [, init] =
      fetchMock.mock.calls.find(([url]) => String(url).includes('forum_thread')) ?? [];
    expect(init?.headers).toEqual({ apikey: 'publishable', 'Content-Type': 'application/json' });
  });

  it('soon forgets what was deleted', async () => {
    mockFetch();
    const response = await preview(`page=forum&thread=${ID}`);
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toBe(
      'max-age=300, stale-while-revalidate=0'
    );
  });

  it.each([
    ['is not for everyone', `page=forum&thread=${ID}`, {}],
    ['has a mistyped address', 'page=forum&thread=new', {}]
  ])('answers 404 when it %s', async (_, query) => {
    mockFetch({ forum_thread: () => Response.json({ message: 'not_found' }, { status: 404 }) });
    const response = await preview(query);
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('data-bot-text');
  });

  it('answers 503 when the database does not', async () => {
    mockFetch({ forum_replies: () => new Response('', { status: 500 }) });
    const response = await preview(`page=forum&thread=${ID}`);
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('is not there while the forum is hidden', async () => {
    vi.stubEnv('VITE_FORUM_HIDDEN', 'true');
    const fetchMock = mockFetch();
    expect((await preview('page=forum')).status).toBe(404);
    expect((await preview('page=forum-sitemap')).status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('waits for its own "false" on the production site', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    mockFetch();
    expect((await preview('page=forum')).status).toBe(404);
    vi.stubEnv('VITE_FORUM_HIDDEN', 'false');
    expect((await preview('page=forum')).status).toBe(200);
  });

  it('has a sitemap', async () => {
    mockFetch();
    const response = await preview('page=forum-sitemap');
    const xml = await response.text();
    expect(response.headers.get('Content-Type')).toContain('application/xml');
    expect(xml).toContain('<loc>https://weather.example/ru/forum</loc>');
    expect(xml).toContain(
      `<loc>https://weather.example/forum/${ID}</loc><lastmod>2026-12-29</lastmod>`
    );
  });
});
