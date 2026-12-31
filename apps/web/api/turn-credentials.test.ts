import { GET } from './turn-credentials';

const STUN = { urls: 'stun:stun.cloudflare.com:3478' };
const ID = '3f0f7e0c-5a53-4c39-9d0b-0d7a3c9e1a11';

const get = (token?: string) =>
  GET(
    new Request('https://weather.example/api/turn-credentials', {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
  );

describe('GET /api/turn-credentials', () => {
  let status: string;
  let relay: () => Response;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith('https://rtc.live.cloudflare.com/')) return relay();
    if (url.includes('user_access')) return Response.json([{ status, suspended_until: null }]);
    const isKnown = new Headers(init?.headers).get('Authorization') === 'Bearer token';
    return isKnown ? Response.json({ id: ID }) : new Response(null, { status: 403 });
  });
  const relayCalls = () =>
    fetchMock.mock.calls.filter(([url]) => url.startsWith('https://rtc.live.cloudflare.com/'));

  beforeEach(() => {
    status = 'active';
    relay = () =>
      Response.json(
        {
          iceServers: [
            { urls: ['stun:stun.cloudflare.com:3478'] },
            { urls: ['turn:turn.cloudflare.com:3478'], username: 'name', credential: 'pass' }
          ]
        },
        { status: 201 }
      );
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
    vi.stubEnv('TURN_KEY_ID', 'key');
    vi.stubEnv('TURN_KEY_API_TOKEN', 'k1secret');
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    fetchMock.mockClear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('gives a signed-in person a relay with short-lived credentials', async () => {
    const response = await get('token');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const text = await response.text();
    expect(text).not.toContain('k1secret');
    expect(JSON.parse(text)).toEqual({
      iceServers: [
        STUN,
        {
          urls: expect.arrayContaining(['turns:turn.cloudflare.com:443?transport=tcp']),
          username: 'name',
          credential: 'pass'
        }
      ]
    });
    const [url, init] = relayCalls()[0] ?? [];
    expect(url).toContain('/turn/keys/key/credentials/generate-ice-servers');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer k1secret');
    // The account can be told apart, but not by Cloudflare.
    const body = String(init?.body);
    expect(JSON.parse(body)).toEqual({
      ttl: 7200,
      customIdentifier: expect.stringMatching(/^[\da-f]{32}$/)
    });
    expect(body).not.toContain(ID);
    await get('token');
    expect(relayCalls()[1]?.[1]?.body).toBe(body);
  });

  it('gives none to a guest, a forged session or a banned person', async () => {
    expect((await get()).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await get('forged')).status).toBe(401);
    status = 'banned';
    expect((await get('token')).status).toBe(403);
    expect(relayCalls()).toEqual([]);
  });

  it.each([
    ['refuses', () => new Response(null, { status: 401 })],
    ['sends no credentials', () => Response.json({ iceServers: [STUN] })]
  ])('fails when Cloudflare %s', async (_, answer) => {
    relay = answer;
    expect((await get('token')).status).toBe(502);
  });

  it('needs no one signed in without a relay', async () => {
    vi.stubEnv('TURN_KEY_API_TOKEN', '');
    expect(await (await get()).json()).toEqual({ iceServers: [STUN] });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
