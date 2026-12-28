import { DELETE, POST } from './account';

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

describe('emails about the account', () => {
  const EMAIL = 'ann@example.com';

  interface Answers {
    createdAt?: string;
    claim?: number;
    email?: number;
    deletion?: number;
  }

  function mockServices({ createdAt, claim = 201, email = 200, deletion = 200 }: Answers = {}) {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      if (url.startsWith('https://api.resend.com/')) return new Response(null, { status: email });
      if (url.includes('/rest/v1/welcome_emails')) {
        return new Response(null, { status: init.method === 'POST' ? claim : 204 });
      }
      if (url.includes('/rest/v1/user_access')) {
        return Response.json([{ status: 'active', suspended_until: null }]);
      }
      if (url.includes('/rest/v1/rpc/')) return Response.json(false);
      if (init.method === 'DELETE') return new Response(null, { status: deletion });
      return Response.json({
        id: USER_ID,
        email: EMAIL,
        created_at: createdAt ?? new Date().toISOString()
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const calls = (part: string) => fetchMock.mock.calls.filter(([url]) => url.includes(part));
    return {
      fetchMock,
      claims: () => calls('welcome_emails').map(([, init]) => init.method),
      emails: () =>
        calls('api.resend.com').map(([, init]) => ({
          ...(JSON.parse(String(init.body)) as Record<
            'from' | 'subject' | 'text' | 'html',
            string
          > & {
            to: string[];
          }),
          key: new Headers(init.headers).get('Idempotency-Key')
        }))
    };
  }

  const call = (method: 'POST' | 'DELETE', language = 'uk', headers: Record<string, string> = {}) =>
    (method === 'POST' ? POST : DELETE)(
      new Request(`${SITE}/api/account?language=${language}`, {
        method,
        headers: { Origin: SITE, Authorization: 'Bearer user-token', ...headers }
      })
    );

  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
    vi.stubEnv('RESEND_API_KEY', 'key');
    vi.stubEnv('CONTACT_EMAIL_FROM', 'Skyhood <hello@weather.example>');
    vi.stubEnv('VAPID_PRIVATE_KEY', 'vapid');
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('welcomes a new account in its language', async () => {
    const { claims, emails } = mockServices();
    expect((await call('POST')).status).toBe(204);
    expect(claims()).toEqual(['POST']);
    const [email] = emails();
    expect(email).toMatchObject({
      from: 'Skyhood <hello@weather.example>',
      to: [EMAIL],
      subject: 'Вітаємо у Skyhood',
      key: `welcome/${USER_ID}`
    });
    for (const body of [email?.text, email?.html]) {
      expect(body).toContain(`${SITE}/account/friends`);
      expect(body).toContain(`${SITE}/account/settings`);
      expect(body).toContain(`${SITE}/uk/privacy`);
      expect(body).toContain('попередження про погоду');
    }
    expect(email?.html).toContain(`url(${SITE}/email/sky.jpg)`);
    expect(email?.html).toContain(`src="${SITE}/email/logo.png"`);
  });

  it('writes in English when the language is unknown', async () => {
    const { emails } = mockServices();
    await call('POST', 'xx');
    expect(emails()[0]?.subject).toBe('Welcome to Skyhood');
  });

  it('does not offer warnings that the site can not send', async () => {
    vi.stubEnv('VAPID_PRIVATE_KEY', '');
    const { emails } = mockServices();
    await call('POST', 'en');
    expect(emails()[0]?.text).not.toContain('warnings');
  });

  it.each([
    ['another tab has claimed it', { claim: 409 }],
    ['the account is older than a day', { createdAt: '2020-01-01T00:00:00Z' }],
    ['the date is not readable', { createdAt: '?' }]
  ])('sends no welcome when %s', async (_name, answers) => {
    const { emails } = mockServices(answers);
    expect((await call('POST')).status).toBe(204);
    expect(emails()).toEqual([]);
  });

  it('lets the next start try again when sending fails', async () => {
    const { claims } = mockServices({ email: 500 });
    expect((await call('POST')).status).toBe(502);
    expect(claims()).toEqual(['POST', 'DELETE']);
  });

  it('sends nothing when claiming fails', async () => {
    const { emails, claims } = mockServices({ claim: 500 });
    expect((await call('POST')).status).toBe(502);
    // The row may be there although the answer was a failure.
    expect(claims()).toEqual(['POST', 'DELETE']);
    expect(emails()).toEqual([]);
  });

  it.each([
    ['another site', { Origin: 'https://evil.example' }, 403],
    ['no token', { Authorization: '' }, 401]
  ])('refuses a welcome for %s', async (_name, headers, status) => {
    const { fetchMock } = mockServices();
    expect((await call('POST', 'en', headers)).status).toBe(status);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('confirms a deletion', async () => {
    const { emails } = mockServices();
    expect((await call('DELETE', 'ru')).status).toBe(204);
    expect(emails()).toMatchObject([
      { to: [EMAIL], subject: 'Ваш аккаунт Skyhood удалён', key: `deleted/${USER_ID}` }
    ]);
  });

  it('answers a deletion without waiting for the email', async () => {
    const { fetchMock } = mockServices();
    const answer = fetchMock.getMockImplementation();
    fetchMock.mockImplementation((url, init) =>
      url.startsWith('https://api.resend.com/')
        ? new Promise(() => {})
        : (answer?.(url, init) ?? Promise.reject(new Error('no answer')))
    );
    expect((await call('DELETE')).status).toBe(204);
  });

  it('confirms nothing when the deletion failed', async () => {
    const { emails } = mockServices({ deletion: 500 });
    expect((await call('DELETE')).status).toBe(502);
    expect(emails()).toEqual([]);
  });

  it('deletes the account even if the email fails, and logs no address', async () => {
    mockServices({ email: 422 });
    expect((await call('DELETE')).status).toBe(204);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(EMAIL);
  });

  it('writes to nobody without a sender on our own domain', async () => {
    vi.stubEnv('CONTACT_EMAIL_FROM', '');
    const { emails } = mockServices();
    expect((await call('POST')).status).toBe(204);
    expect((await call('DELETE')).status).toBe(204);
    expect(emails()).toEqual([]);
  });
});
