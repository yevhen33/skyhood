import { POST } from './send-emails';

const SITE = 'https://weather.example';
const id = (n: number) => `3f0f7e0c-5a53-4c39-9d0b-0d7a3c9e1a1${n}`;
const notice = (n: number, changes: object = {}) => ({
  id: id(n),
  kind: 'banned',
  email: `p${n}@example.com`,
  language: 'en',
  suspended_until: null,
  ...changes
});
const news = (n: number) => ({
  id: id(n),
  kind: 'news',
  email: `p${n}@example.com`,
  language: 'ru',
  subject: 'Тема',
  body: 'Текст',
  token: id(9)
});

interface Call {
  url: string;
  headers: Headers;
  body: Record<string, unknown>;
}
let calls: Call[];

function stubFetch(queue: unknown, { refused = [] as string[], finish = [204] } = {}) {
  calls = [];
  const finishes = [...finish];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    calls.push({ url, headers: new Headers(init.headers), body });
    if (url.endsWith('claim_emails')) return Response.json(queue);
    if (url.endsWith('finish_emails')) return new Response(null, { status: finishes.shift() });
    const isRefused = refused.some(email => JSON.stringify(body.to).includes(email));
    return new Response(null, { status: isRefused ? 429 : 200 });
  });
}
const called = (part: string) => calls.filter(({ url }) => url.includes(part));

async function post(secret = 'job'): Promise<Response> {
  const answer = POST(
    new Request(`${SITE}/api/send-emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}` }
    })
  );
  await vi.runAllTimersAsync();
  return answer;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('SUPABASE_SECRET_KEY', 'secret');
  vi.stubEnv('PUSH_CHECK_SECRET', 'job');
  vi.stubEnv('RESEND_API_KEY', 'key');
  vi.stubEnv('CONTACT_EMAIL_FROM', 'Skyhood <hello@weather.example>');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('sends what waits and confirms it', async () => {
  stubFetch([
    notice(1, { kind: 'suspended', suspended_until: '2027-01-12T14:30:00+00:00' }),
    news(2)
  ]);
  const response = await post();
  expect(await response.json()).toEqual({ sent: 2, failed: 0 });
  const [first, second] = called('api.resend.com');
  expect(first?.body).toMatchObject({
    to: ['p1@example.com'],
    subject: 'Your Skyhood account is suspended'
  });
  expect(first?.headers.get('Idempotency-Key')).toBe(`queue/${id(1)}`);
  expect(second?.body).toMatchObject({
    to: ['p2@example.com'],
    subject: 'Тема',
    headers: { 'List-Unsubscribe': `<${SITE}/api/unsubscribe?token=${id(9)}>` }
  });
  expect(called('finish_emails')[0]?.body).toEqual({ sent_ids: [id(1), id(2)] });
});

it('confirms only what was taken, and logs no address', async () => {
  stubFetch([notice(1), notice(2)], { refused: ['p1@example.com'] });
  expect(await (await post()).json()).toEqual({ sent: 1, failed: 1 });
  expect(called('finish_emails')[0]?.body).toEqual({ sent_ids: [id(2)] });
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('@');
});

it('leaves out an unusable email and sends the others', async () => {
  stubFetch([{ id: 'broken' }, notice(2)]);
  expect(await (await post()).json()).toEqual({ sent: 1, failed: 0 });
});

it('confirms again when the first try fails', async () => {
  stubFetch([notice(1)], { finish: [500, 204] });
  expect((await post()).status).toBe(200);
  expect(called('finish_emails')).toHaveLength(2);
});

it('does nothing with an empty queue', async () => {
  stubFetch([]);
  expect((await post()).status).toBe(200);
  expect(calls).toHaveLength(1);
});

it('refuses callers without the secret, before asking the database', async () => {
  stubFetch([notice(1)]);
  expect((await post('wrong')).status).toBe(401);
  expect(calls).toHaveLength(0);
});

it.each(['PUSH_CHECK_SECRET', 'RESEND_API_KEY', 'CONTACT_EMAIL_FROM'])(
  'claims nothing without %s',
  async name => {
    vi.stubEnv(name, '');
    stubFetch([notice(1)]);
    expect((await post('')).status).toBe(503);
    expect(calls).toHaveLength(0);
  }
);
