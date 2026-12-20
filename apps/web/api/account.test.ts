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
  deletion = () => Response.json({})
}: { user?: () => Response; deletion?: () => Response } = {}) {
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) =>
    init.method === 'DELETE' ? deletion() : user()
  );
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

    const [check, deletion] = fetchMock.mock.calls;
    expect(check?.[0]).toBe('https://project.supabase.co/auth/v1/user');
    const checkHeaders = new Headers(check?.[1].headers);
    expect(checkHeaders.get('Authorization')).toBe('Bearer user-token');
    expect(checkHeaders.get('apikey')).toBe('publishable');
    expect(deletion?.[0]).toBe(`https://project.supabase.co/auth/v1/admin/users/${USER_ID}`);
    expect(new Headers(deletion?.[1].headers).get('apikey')).toBe('secret');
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
