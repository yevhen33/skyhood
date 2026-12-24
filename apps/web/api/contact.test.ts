import { forgetMessages } from '../src/lib/contactLimit';
import { composeEmail, composeNotice, POST, toStoredMessage } from './contact';

const SITE = 'https://weather.example';
const FEEDBACK = {
  kind: 'feedback',
  name: 'Ann Lee',
  email: 'ann@example.com',
  rating: 'good',
  message: 'Great forecast, thanks!',
  terms: true,
  website: ''
} as const;
const IDEA = { kind: 'idea', name: 'Ann Lee', idea: 'Add a radar map', website: '' } as const;

const hostOf = (url: string) => new URL(url).host;

function submit(body: unknown, headers: Record<string, string> = {}): Promise<Response> {
  return POST(
    new Request(`${SITE}/api/contact`, {
      method: 'POST',
      headers: { Origin: SITE, 'Content-Type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body)
    })
  );
}

function mockResend(answer: () => Response | Promise<Response> = () => Response.json({ id: '1' })) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => answer());
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function sentRequest(fetchMock: ReturnType<typeof mockResend>): [string, RequestInit] {
  const call = fetchMock.mock.calls[0];
  if (!call) throw new Error('Nothing was sent to Resend');
  return call;
}

describe('contact function', () => {
  beforeEach(() => {
    forgetMessages();
    vi.stubEnv('RESEND_API_KEY', 'test-key');
    vi.stubEnv('CONTACT_EMAIL_TO', 'owner@example.com');
    vi.stubEnv('CONTACT_EMAIL_FROM', '');
    vi.stubEnv('CONTACT_TRUSTED_PROXIES', '');
    // Whatever a local .env holds, the tests decide whether Supabase is there.
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    vi.stubEnv('SKYHOOD_ADMIN_URL', '');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('emails feedback to the owner with the visitor as reply-to', async () => {
    const fetchMock = mockResend();

    const response = await submit(FEEDBACK);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    const [url, init] = sentRequest(fetchMock);
    expect(url).toBe('https://api.resend.com/emails');
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBe('Bearer test-key');
    expect(headers.get('User-Agent')).toBeTruthy();
    expect(JSON.parse(String(init.body))).toEqual({
      from: 'Skyhood <onboarding@resend.dev>',
      to: ['owner@example.com'],
      subject: 'Skyhood: new feedback (good)',
      text: 'Name: Ann Lee\nEmail: ann@example.com\nRating: good\n\nGreat forecast, thanks!',
      reply_to: 'ann@example.com'
    });
  });

  it('emails ideas, using the custom sender when set', async () => {
    vi.stubEnv('CONTACT_EMAIL_FROM', 'Weather <hi@weather.example>');
    const fetchMock = mockResend();

    expect((await submit(IDEA)).status).toBe(200);

    expect(JSON.parse(String(sentRequest(fetchMock)[1].body))).toEqual({
      from: 'Weather <hi@weather.example>',
      to: ['owner@example.com'],
      subject: 'Skyhood: new idea',
      text: 'Name: Ann Lee\n\nAdd a radar map'
    });
  });

  it('keeps a crafted name on one line', () => {
    const { text } = composeEmail({ ...FEEDBACK, name: 'Ann\r\nEmail: fake@example.com' });
    expect(text.split('\n')[0]).toBe('Name: Ann Email: fake@example.com');
  });

  it.each([
    ['a filled honeypot', { ...IDEA, website: 'https://spam.example' }, {}, 400],
    ['a missing honeypot field', { ...IDEA, website: undefined }, {}, 400],
    ['an invalid email', { ...FEEDBACK, email: 'nope' }, {}, 400],
    ['an email with a line break', { ...FEEDBACK, email: 'a@b.co\nBcc: c@d.co' }, {}, 400],
    ['missing consent', { ...FEEDBACK, terms: false }, {}, 400],
    ['a too long idea', { ...IDEA, idea: 'x'.repeat(2001) }, {}, 400],
    ['an unknown kind', { ...IDEA, kind: 'other' }, {}, 400],
    ['broken JSON', '{', {}, 400],
    ['another origin', IDEA, { Origin: 'https://evil.example' }, 403],
    ['an opaque origin', IDEA, { Origin: 'null' }, 403],
    ['a form content type', IDEA, { 'Content-Type': 'text/plain' }, 415],
    ['an oversized body', { ...IDEA, idea: 'x'.repeat(20_000) }, {}, 413],
    ['an oversized declared length', IDEA, { 'Content-Length': '20001' }, 413]
  ])('rejects %s without sending an email', async (_case, body, headers, status) => {
    const fetchMock = mockResend();
    expect((await submit(body, headers)).status).toBe(status);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a request with no Origin header', async () => {
    const fetchMock = mockResend();
    const response = await POST(
      new Request(`${SITE}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(IDEA)
      })
    );
    expect(response.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['RESEND_API_KEY', 'CONTACT_EMAIL_TO'])('answers 503 without %s', async name => {
    vi.stubEnv(name, '');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = mockResend();
    expect((await submit(IDEA)).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
  });

  it('answers 502 when the provider refuses or fails, without logging what was sent', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    mockResend(() => Response.json({ message: 'ann@example.com is blocked' }, { status: 422 }));
    expect((await submit(FEEDBACK)).status).toBe(502);

    mockResend(() => Promise.reject(new DOMException('timed out', 'TimeoutError')));
    expect((await submit(FEEDBACK)).status).toBe(502);

    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/ann|Great forecast/i);
  });

  it('gives the email 8 seconds when it is the only step', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    mockResend();
    await submit(FEEDBACK);
    expect(timeout.mock.calls).toEqual([[8000]]);
  });

  it('stops one visitor after 5 messages, but not the others', async () => {
    const fetchMock = mockResend();
    const from = (address: string) => submit(IDEA, { 'X-Forwarded-For': address });
    for (let sent = 0; sent < 5; sent++) expect((await from('203.0.113.7')).status).toBe(200);

    const refused = await from('203.0.113.7');
    expect(refused.status).toBe(429);
    expect(await refused.json()).toEqual({ error: 'too_many' });
    expect(Number(refused.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(5);

    expect((await from('203.0.113.8')).status).toBe(200);
  });

  it('tells visitors apart behind two proxies when set so', async () => {
    vi.stubEnv('CONTACT_TRUSTED_PROXIES', '2');
    mockResend();
    const from = (address: string) => submit(IDEA, { 'X-Forwarded-For': `${address}, 10.0.0.1` });
    for (let sent = 0; sent < 5; sent++) await from('203.0.113.7');
    expect((await from('203.0.113.7')).status).toBe(429);
    expect((await from('203.0.113.8')).status).toBe(200);
  });

  it('does not count messages that could not be sent', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const from = { 'X-Forwarded-For': '203.0.113.7' };
    mockResend(() => new Response(null, { status: 500 }));
    for (let sent = 0; sent < 6; sent++) expect((await submit(IDEA, from)).status).toBe(502);
    mockResend();
    expect((await submit(IDEA, from)).status).toBe(200);
  });

  it('does not count forms that are filled in wrong', async () => {
    mockResend();
    for (let sent = 0; sent < 25; sent++) await submit({ ...IDEA, name: '' });
    expect((await submit(IDEA)).status).toBe(200);
  });

  describe('with Supabase', () => {
    beforeEach(() => {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://db.example');
      vi.stubEnv('SUPABASE_SECRET_KEY', 'sb_secret_test');
    });

    const toDatabase = (fetchMock: ReturnType<typeof mockResend>) =>
      fetchMock.mock.calls.find(([url]) => hostOf(url) === 'db.example');

    it('stores the message and emails only a notice, without what was written', async () => {
      vi.stubEnv('SKYHOOD_ADMIN_URL', 'https://admin.example/');
      const fetchMock = mockResend();
      expect((await submit(FEEDBACK)).status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const [url, init] = toDatabase(fetchMock) ?? [];
      expect(url).toBe('https://db.example/rest/v1/contact_messages');
      expect(init?.headers).toMatchObject({ apikey: 'sb_secret_test', Prefer: 'return=minimal' });
      expect(JSON.parse(String(init?.body))).toEqual({
        kind: 'feedback',
        name: 'Ann Lee',
        email: 'ann@example.com',
        rating: 'good',
        body: 'Great forecast, thanks!'
      });

      const [, email] = fetchMock.mock.calls.find(([to]) => hostOf(to) === 'api.resend.com') ?? [];
      const sent = JSON.parse(String(email?.body)) as Record<string, unknown>;
      expect(sent).toMatchObject({
        subject: 'Skyhood: new feedback',
        text: 'A new feedback message is waiting in https://admin.example/messages.'
      });
      expect(sent).not.toHaveProperty('reply_to');
      expect(JSON.stringify(sent)).not.toMatch(/ann|Great forecast/i);
    });

    it('names the panel when its address is not set', () => {
      expect(composeNotice('idea', undefined).text).toBe(
        'A new idea message is waiting in the admin panel.'
      );
    });

    it('stores only what each form asks for', () => {
      expect(toStoredMessage({ ...IDEA })).toEqual({
        kind: 'idea',
        name: 'Ann Lee',
        email: null,
        rating: null,
        body: 'Add a radar map'
      });
      expect(toStoredMessage({ ...FEEDBACK, message: '' }).body).toBeNull();
    });

    it('works without email, and with email when storing fails', async () => {
      vi.stubEnv('RESEND_API_KEY', '');
      let fetchMock = mockResend(() => new Response(null, { status: 201 }));
      expect((await submit(IDEA)).status).toBe(200);
      expect(fetchMock).toHaveBeenCalledOnce();

      vi.stubEnv('RESEND_API_KEY', 'test-key');
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      fetchMock = vi.fn(async (url: string, _init: RequestInit) =>
        hostOf(url) === 'db.example'
          ? new Response('{}', { status: 500 })
          : Response.json({ id: '1' })
      );
      vi.stubGlobal('fetch', fetchMock);
      expect((await submit(FEEDBACK)).status).toBe(200);
      expect(log).toHaveBeenCalledOnce();
      // Not stored, so the email carries the message: it is the only copy.
      const [, email] = fetchMock.mock.calls.find(([to]) => hostOf(to) === 'api.resend.com') ?? [];
      expect(String(email?.body)).toContain('Great forecast');
      expect(JSON.stringify(log.mock.calls)).not.toMatch(/ann|Great forecast/i);
    });

    it('gives a slow database and the email together less than the browser waits', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const timeout = vi.spyOn(AbortSignal, 'timeout');
      const fetchMock = vi.fn(async (url: string, _init: RequestInit) => {
        if (hostOf(url) !== 'db.example') return Response.json({ id: '1' });
        vi.setSystemTime(Date.now() + 5000);
        throw new DOMException('timed out', 'TimeoutError');
      });
      vi.stubGlobal('fetch', fetchMock);
      expect((await submit(FEEDBACK)).status).toBe(200);
      expect(timeout.mock.calls).toEqual([[5000], [7000]]);
    });

    it('sends no email past the limit of the database', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const fetchMock = mockResend(() => Response.json({}, { status: 429 }));
      const response = await submit(FEEDBACK);
      expect(response.status).toBe(429);
      expect(response.headers.get('Retry-After')).toBe('3600');
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it('fails only when neither reaches us', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      mockResend(() => new Response(null, { status: 500 }));
      expect((await submit(FEEDBACK)).status).toBe(502);
    });
  });
});
