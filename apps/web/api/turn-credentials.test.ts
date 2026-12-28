import { createHmac } from 'node:crypto';
import { buildIceServers, GET } from './turn-credentials';

describe('buildIceServers', () => {
  it('gives STUN only when no TURN server is configured', () => {
    const servers = buildIceServers({}, 1_000, 'ann');
    expect(servers).toEqual([{ urls: 'stun:stun.l.google.com:19302' }]);
  });

  it('adds short-lived TURN credentials when configured', () => {
    const servers = buildIceServers(
      { TURN_URLS: 'turn:relay.example:3478, turns:relay.example:5349', TURN_SECRET: 'shh' },
      1_000,
      'ann'
    );
    expect(servers[0]).toEqual({ urls: 'stun:stun.l.google.com:19302' });
    const turn = servers[1];
    expect(turn?.urls).toEqual(['turn:relay.example:3478', 'turns:relay.example:5349']);
    // Username is the expiry; credential is the coturn HMAC of it.
    expect(turn?.username).toBe('4600:ann');
    const expected = createHmac('sha1', 'shh').update('4600:ann').digest('base64');
    expect(turn?.credential).toBe(expected);
  });

  it('ignores a blank TURN secret', () => {
    const servers = buildIceServers(
      { TURN_URLS: 'turn:relay.example:3478', TURN_SECRET: '' },
      1_000,
      'ann'
    );
    expect(servers).toHaveLength(1);
  });
});

describe('GET', () => {
  const get = (token?: string) =>
    GET(
      new Request('https://weather.example/api/turn-credentials', {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      })
    );
  let status = 'active';
  const ID = '3f0f7e0c-5a53-4c39-9d0b-0d7a3c9e1a11';
  const fetchMock = vi.fn(async (url: string) =>
    Response.json(url.includes('user_access') ? [{ status, suspended_until: null }] : { id: ID })
  );

  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    status = 'active';
    vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
    vi.stubEnv('TURN_URLS', 'turn:relay.example');
    vi.stubEnv('TURN_SECRET', 'shh');
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    fetchMock.mockClear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('gives a relay only to a signed-in person', async () => {
    expect((await get()).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }) as Response);
    expect((await get('forged')).status).toBe(401);
    const { iceServers } = (await (await get('token')).json()) as {
      iceServers: { username?: string }[];
    };
    expect(iceServers[1]?.username).toMatch(new RegExp(`^\\d+:${ID}$`));
  });

  it('gives none to a banned person, whose session still works', async () => {
    status = 'banned';
    expect((await get('token')).status).toBe(403);
  });

  it('needs no one signed in without a relay, and gives none when the check fails', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }) as Response);
    expect((await get('token')).status).toBe(502);
    vi.stubEnv('TURN_SECRET', '');
    expect(await (await get()).json()).toEqual({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
  });
});
