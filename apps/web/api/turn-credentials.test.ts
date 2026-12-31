import { GET } from './turn-credentials';

const STUN = { urls: 'stun:stun.l.google.com:19302' };
const ID = '3f0f7e0c-5a53-4c39-9d0b-0d7a3c9e1a11';

const get = (token?: string) =>
  GET(
    new Request('https://weather.example/api/turn-credentials', {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
  );

describe('GET /api/turn-credentials', () => {
  let status = 'active';
  const fetchMock = vi.fn(async (url: string) =>
    Response.json(url.includes('user_access') ? [{ status, suspended_until: null }] : { id: ID })
  );

  beforeEach(() => {
    status = 'active';
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
    vi.stubEnv('TURN_USERNAME', 'name');
    vi.stubEnv('TURN_PASSWORD', 'pass');
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    fetchMock.mockClear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('gives a relay to a signed-in person', async () => {
    const response = await get('token');
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({
      iceServers: [
        STUN,
        {
          urls: expect.arrayContaining(['turns:standard.relay.metered.ca:443?transport=tcp']),
          username: 'name',
          credential: 'pass'
        }
      ]
    });
  });

  it('gives none to a guest or a forged session', async () => {
    const guest = await get();
    expect(guest.status).toBe(401);
    expect(await guest.text()).not.toContain('pass');
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }) as Response);
    expect((await get('forged')).status).toBe(401);
  });

  it('gives none to a banned person, whose session still works', async () => {
    status = 'banned';
    expect((await get('token')).status).toBe(403);
  });

  it('gives none when the check fails', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }) as Response);
    expect((await get('token')).status).toBe(502);
  });

  it('needs no one signed in without a relay', async () => {
    vi.stubEnv('TURN_PASSWORD', '');
    expect(await (await get()).json()).toEqual({ iceServers: [STUN] });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
