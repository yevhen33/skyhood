import * as handlers from './unsubscribe';

const TOKEN = '3f0f7e0c-5a53-4c39-9d0b-0d7a3c9e1a11';
const post = (token: string) =>
  handlers.POST(
    new Request(`https://weather.example/api/unsubscribe?token=${token}`, {
      method: 'POST',
      body: 'List-Unsubscribe=One-Click'
    })
  );

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('withdraws the consent, also when a mail app asks', async () => {
  const fetchMock = vi.fn(
    async (_url: string, _init: RequestInit) => new Response(null, { status: 204 })
  );
  vi.stubGlobal('fetch', fetchMock);
  expect((await post(TOKEN)).status).toBe(204);
  const [url, init] = fetchMock.mock.calls[0] ?? [];
  expect(url).toBe('https://project.supabase.co/rest/v1/rpc/unsubscribe_newsletter');
  expect(init?.body).toBe(JSON.stringify({ token: TOKEN }));
});

it('answers only POST: link scanners open every link', () => {
  expect(Object.keys(handlers)).toEqual(['POST']);
});

it('refuses anything but a token, and says when it failed', async () => {
  const fetchMock = vi.fn(async () => new Response(null, { status: 500 }));
  vi.stubGlobal('fetch', fetchMock);
  expect((await post('x')).status).toBe(400);
  expect(fetchMock).not.toHaveBeenCalled();
  expect((await post(TOKEN)).status).toBe(502);
});
