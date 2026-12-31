import {
  addReply,
  addThread,
  deleteContent,
  editReply,
  editThread,
  loadFeed,
  loadReplies,
  loadThread,
  loadSections,
  loadSuggestions,
  loadWeek,
  reportContent,
  setHeart,
  deleteSuggestion,
  suggestSection
} from './forum';
import { SESSION_STORAGE_KEY } from '../lib/accounts';
import { getSupabase } from './supabase';

vi.mock('./supabase', () => ({ getSupabase: vi.fn() }));

const ID = '11111111-1111-4111-8111-111111111111';
const PLACE = { id: 1, name: 'Lviv', latitude: 49.8, longitude: 24, timezone: 'Europe/Kyiv' };
const VALUES = { topic: 'travel', title: 'Title', body: 'Text' } as const;

function mockRpc(data: unknown = null, error: { message: string } | null = null, status = 200) {
  const rpc = vi.fn(async (..._args: unknown[]) => ({ data, error, status }));
  vi.mocked(getSupabase).mockResolvedValue({ rpc } as unknown as Awaited<
    ReturnType<typeof getSupabase>
  >);
  return rpc;
}

afterEach(() => {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('forum', () => {
  it('asks for a page after the last conversation', async () => {
    const rpc = mockRpc([]);
    expect(await loadFeed('mine', 'travel', { time: 't', id: ID })).toEqual([]);
    await loadFeed('all', null, null);
    await loadReplies(ID, { time: 't', id: 'r' });
    expect(rpc.mock.calls).toEqual([
      ['forum_feed', { scope: 'mine', only_topic: 'travel', before_time: 't', before_id: ID }],
      ['forum_feed', { scope: 'all', only_topic: null, before_time: null, before_id: null }],
      ['forum_replies', { thread: ID, after_time: 't', after_id: 'r' }]
    ]);
  });

  it('refuses rows of an unknown shape', async () => {
    mockRpc([{ id: ID }]);
    await expect(loadFeed('all', null, null)).rejects.toThrow();
  });

  it('does not ask for a mistyped address', async () => {
    const rpc = mockRpc([]);
    await expect(loadThread('new-one')).rejects.toMatchObject({ code: 'gone' });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('loads the sections and the week', async () => {
    const section = {
      slug: 'travel',
      name_en: 'Travel',
      name_uk: 'Подорожі',
      name_ru: 'Путешествия',
      closed: false,
      threads: 2
    };
    mockRpc([section]);
    expect(await loadSections()).toEqual([section]);
    const week = [{ id: ID, title: 'Title', replies: 3 }];
    mockRpc(week);
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    expect(await loadWeek()).toEqual(week);
  });

  it('gets the week for a guest without supabase-js', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    vi.mocked(getSupabase).mockClear();
    const week = [{ id: ID, title: 'Title', replies: 3 }];
    const fetchMock = vi.fn(async (..._args: unknown[]) => Response.json(week));
    vi.stubGlobal('fetch', fetchMock);
    expect(await loadWeek()).toEqual(week);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://project.supabase.co/rest/v1/rpc/forum_week');
    expect(getSupabase).not.toHaveBeenCalled();
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));
    await expect(loadWeek()).rejects.toMatchObject({ status: 503 });
  });

  it('sends only the known fields of a city', async () => {
    const rpc = mockRpc(ID);
    const place = { ...PLACE, population: 700000 };
    expect(await addThread({ ...VALUES, audience: 'invited', invited: ['ann'], place })).toBe(ID);
    await editThread(ID, { ...VALUES, place: null });
    expect(rpc.mock.calls).toEqual([
      ['add_forum_thread', { ...VALUES, audience: 'invited', invited: ['ann'], place: PLACE }],
      ['edit_forum_thread', { ...VALUES, thread: ID, place: null }]
    ]);
  });

  it('changes replies, hearts and reports', async () => {
    const rpc = mockRpc();
    await addReply(ID, null, 'Hi');
    await editReply('r', 'Hello');
    await deleteContent('thread', ID);
    await deleteContent('reply', 'r');
    await setHeart('reply', 'r', true);
    await reportContent('thread', ID, 'spam', 'Ads');
    expect(rpc.mock.calls).toEqual([
      ['add_forum_reply', { thread: ID, parent: null, body: 'Hi' }],
      ['edit_forum_reply', { reply: 'r', body: 'Hello' }],
      ['delete_forum_thread', { thread: ID }],
      ['delete_forum_reply', { reply: 'r' }],
      ['set_forum_heart', { kind: 'reply', content: 'r', hearted: true }],
      ['report_forum_content', { kind: 'thread', content: ID, reason: 'spam', details: 'Ads' }]
    ]);
  });

  it.each([
    ['not_found', 404, 'gone'],
    ['not_friends', 403, 'notFriends'],
    ['hidden_by_moderator', 403, 'hidden'],
    ['too_many_requests', 429, 'tooMany']
  ])('names the refusal %s', async (message, status, code) => {
    mockRpc(null, { message }, status);
    await expect(addReply(ID, null, 'Hi')).rejects.toMatchObject({ code });
  });

  it('suggests a section and takes it back', async () => {
    const rpc = mockRpc();
    await suggestSection('Parties', 'Where to go');
    await deleteSuggestion(3);
    expect(rpc.mock.calls).toEqual([
      ['suggest_forum_section', { name: 'Parties', description: 'Where to go' }],
      ['delete_forum_suggestion', { suggestion: 3 }]
    ]);
  });

  it('loads only the own suggestions, also for an admin', async () => {
    const eq = vi.fn(() => ({
      order: () => ({ limit: async () => ({ data: [], error: null, status: 200 }) })
    }));
    vi.mocked(getSupabase).mockResolvedValue({
      from: () => ({ select: () => ({ eq }) })
    } as unknown as Awaited<ReturnType<typeof getSupabase>>);
    expect(await loadSuggestions('me')).toEqual([]);
    expect(eq).toHaveBeenCalledWith('author_id', 'me');
  });
});
