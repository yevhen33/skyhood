import { DELETE } from './account';

const SITE = 'https://weather.example';
const USER_ID = '3f0f7e0c-5a53-4c39-9d0b-0d7a3c9e1a11';

function remove(headers: Record<string, string> = {}): Promise<Response> {
  return DELETE(
    new Request(`${SITE}/api/account`, {
      method: 'DELETE',
      headers: { Origin: SITE, Authorization: 'Bearer user-token', ...headers }
    })
  );
}

function mockSupabase({
  user = () => Response.json({ id: USER_ID }),
  access = () => Response.json([{ status: 'active', suspended_until: null }]),
  reports = () => Response.json(false),
  deletion = () => Response.json({})
}: Partial<Record<'user' | 'access' | 'reports' | 'deletion', () => Response>> = {}) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    if (init.method === 'DELETE') return deletion();
    if (url.endsWith('/rest/v1/rpc/deletion_waits')) return reports();
    return url.includes('/rest/v1/user_access') ? access() : user();
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('account function', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('deletes the account the token belongs to', async () => {
    const fetchMock = mockSupabase();
    const response = await remove();
    expect(response.status).toBe(204);
    expect(response.headers.get('Cache-Control')).toBe('no-store');

    const [check, accessCheck, reportsCheck, deletion] = fetchMock.mock.calls;
    expect(reportsCheck?.[0]).toBe('https://project.supabase.co/rest/v1/rpc/deletion_waits');
    expect(reportsCheck?.[1].body).toBe(JSON.stringify({ person: USER_ID }));
    expect(accessCheck?.[0]).toBe(
      `https://project.supabase.co/rest/v1/user_access?user_id=eq.${USER_ID}&select=status%2Csuspended_until`
    );
    expect(new Headers(accessCheck?.[1].headers).get('apikey')).toBe('secret');
    expect(check?.[0]).toBe('https://project.supabase.co/auth/v1/user');
    const checkHeaders = new Headers(check?.[1].headers);
    expect(checkHeaders.get('Authorization')).toBe('Bearer user-token');
    expect(checkHeaders.get('apikey')).toBe('publishable');
    expect(deletion?.[0]).toBe(`https://project.supabase.co/auth/v1/admin/users/${USER_ID}`);
    expect(new Headers(deletion?.[1].headers).get('apikey')).toBe('secret');
  });

  it.each([
    ['banned', null],
    ['suspended', '2999-01-01T00:00:00Z']
  ])('keeps a %s account', async (status, until) => {
    const fetchMock = mockSupabase({
      access: () => Response.json([{ status, suspended_until: until }])
    });
    const response = await remove();
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'restricted' });
    expect(fetchMock.mock.calls.some(([, init]) => init.method === 'DELETE')).toBe(false);
  });

  it('keeps an account while a report about it is open', async () => {
    const fetchMock = mockSupabase({ reports: () => Response.json(true) });
    const response = await remove();
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'reported' });
    expect(fetchMock.mock.calls.some(([, init]) => init.method === 'DELETE')).toBe(false);
  });

  it('deletes an account whose suspension has run out', async () => {
    mockSupabase({
      access: () =>
        Response.json([{ status: 'suspended', suspended_until: '2000-01-01T00:00:00Z' }])
    });
    expect((await remove()).status).toBe(204);
  });

  it('answers a repeated request as done', async () => {
    mockSupabase({ deletion: () => new Response(null, { status: 404 }) });
    expect((await remove()).status).toBe(204);
  });

  it.each([
    ['another site', { Origin: 'https://evil.example' }, 403],
    ['no token', { Authorization: '' }, 401],
    ['another kind of authorization', { Authorization: 'Basic abc' }, 401]
  ])('refuses %s without calling Supabase', async (_name, headers, status) => {
    const fetchMock = mockSupabase();
    expect((await remove(headers)).status).toBe(status);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('deletes nothing when the token is not valid', async () => {
    const fetchMock = mockSupabase({ user: () => new Response(null, { status: 403 }) });
    expect((await remove()).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the check fails', { user: () => new Response(null, { status: 500 }) }],
    ['the check answers without an id', { user: () => Response.json({ id: '../other' }) }],
    ['the account check fails', { access: () => new Response(null, { status: 500 }) }],
    ['the reports check fails', { reports: () => new Response(null, { status: 500 }) }],
    ['the deletion fails', { deletion: () => new Response(null, { status: 500 }) }]
  ])('reports a failure when %s', async (_name, answers) => {
    mockSupabase(answers);
    expect((await remove()).status).toBe(502);
  });

  it('is off without the secret key', async () => {
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    const fetchMock = mockSupabase();
    expect((await remove()).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
