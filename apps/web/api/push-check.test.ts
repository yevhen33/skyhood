import type * as WebPush from 'web-push';
import { sendNotification, WebPushError } from 'web-push';
import { POST, PUT } from './push-check';

vi.mock('web-push', async importOriginal => ({
  ...(await importOriginal<typeof WebPush>()),
  sendNotification: vi.fn()
}));

const send = vi.mocked(sendNotification);
const NOW = Date.parse('2026-07-01T12:00:00Z');
const HOUR = 60 * 60;
const USER = '6b0a4c1e-6d0f-4a51-9d7e-2f1f5b8f0a01';
const DEVICES = ['6b0a4c1e-6d0f-4a51-9d7e-2f1f5b8f0a11', '6b0a4c1e-6d0f-4a51-9d7e-2f1f5b8f0a12'];

const device = (id: string) => ({
  id,
  endpoint: `https://fcm.googleapis.com/fcm/send/${id}`,
  p256dh: 'p'.repeat(87),
  auth: 'a'.repeat(22)
});
const place = (id: number, latitude = 50.45) => ({
  id,
  name: `City ${id}`,
  latitude,
  longitude: 30.52
});

const check = (changes: object = {}) => ({
  user_id: USER,
  kinds: ['storm', 'wind'],
  language: 'en',
  temperature_unit: 'celsius',
  wind_unit: 'ms',
  seconds_until_quiet: null,
  places: [place(1)],
  devices: DEVICES.map(device),
  ...changes
});

/** A storm in three hours. */
function forecast(gusts = 4) {
  const from = NOW / 1000 - 2 * HOUR;
  const hours = (value: number, storm = value) =>
    Array.from({ length: 24 }, (_, hour) => (hour === 6 ? storm : value));
  return {
    utc_offset_seconds: 10800,
    hourly: {
      time: Array.from({ length: 24 }, (_, hour) => from + hour * HOUR),
      temperature_2m: hours(20),
      weather_code: hours(1, 95),
      precipitation_probability: hours(0, 90),
      precipitation: hours(0, 3),
      wind_gusts_10m: hours(4, gusts)
    }
  };
}

interface Call {
  url: URL;
  body: Record<string, unknown>;
}
let calls: Call[];
const called = (part: string) => calls.filter(({ url }) => url.pathname.endsWith(part));

function stubFetch(
  checks: object[],
  options: { weather?: () => Response; claims?: object[] } = {}
) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string, init?: RequestInit) => {
      const url = new URL(input);
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Call['body']) : {};
      calls.push({ url, body });
      if (url.hostname === 'api.open-meteo.com') {
        const count = url.searchParams.get('latitude')?.split(',').length ?? 0;
        const list = Array.from({ length: count }, forecast);
        return Promise.resolve(options.weather?.() ?? Response.json(count === 1 ? list[0] : list));
      }
      if (url.pathname.endsWith('list_alert_checks')) return Promise.resolve(Response.json(checks));
      if (url.pathname.endsWith('claim_alerts')) {
        return Promise.resolve(Response.json(options.claims ?? body.alerts));
      }
      return Promise.resolve(new Response(null, { status: 204 }));
    })
  );
}

const post = (secret = 'check-secret') =>
  POST(
    new Request('https://skyhood.example/api/push-check', {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}` }
    })
  );
const refusal = (status: number) =>
  new WebPushError('Received unexpected response code', status, {}, '', 'https://push.example');

beforeEach(() => {
  calls = [];
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  vi.stubEnv('VITE_SUPABASE_URL', 'https://db.example');
  vi.stubEnv('SUPABASE_SECRET_KEY', 'secret-key');
  vi.stubEnv('VITE_VAPID_PUBLIC_KEY', 'public');
  vi.stubEnv('VAPID_PRIVATE_KEY', 'private');
  vi.stubEnv('PUSH_CHECK_SECRET', 'check-secret');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  send.mockReset().mockResolvedValue({ statusCode: 201, body: '', headers: {} });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('sends a warning to every device of the person', async () => {
  stubFetch([check()]);
  const response = await post();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ places: 1, sent: 2, gone: 0, failed: 0 });
  expect(called('claim_alerts')[0]?.body).toEqual({
    alerts: [{ user_id: USER, place_id: 1, kind: 'storm', starts_at: '2026-07-01T15:00:00.000Z' }]
  });
  const [subscription, payload] = send.mock.calls[0] ?? [];
  expect(subscription?.endpoint).toBe(device(DEVICES[0] ?? '').endpoint);
  expect(JSON.parse(String(payload))).toMatchObject({
    title: expect.stringMatching(/^City 1: thunderstorm around 6:00\sPM$/) as string,
    url: '/search/1'
  });
  expect(called('finish_alerts')[0]?.body).toEqual({
    delivered: [{ user_id: USER, place_id: 1, kind: 'storm' }],
    gone_devices: []
  });
});

it('refuses callers without the secret, before asking the database', async () => {
  stubFetch([check()]);
  expect((await post('wrong')).status).toBe(401);
  expect(calls).toHaveLength(0);
});

it('is off without its variables', async () => {
  vi.stubEnv('PUSH_CHECK_SECRET', '');
  stubFetch([check()]);
  expect((await post('')).status).toBe(503);
  expect(calls).toHaveLength(0);
});

it('sends only the kinds the person chose, and only what was not sent yet', async () => {
  stubFetch([check({ kinds: ['wind'] })]);
  await post();
  expect(called('claim_alerts')).toHaveLength(0);

  stubFetch([check()], { claims: [] });
  await post();
  expect(called('claim_alerts')).toHaveLength(1);
  expect(send).not.toHaveBeenCalled();
});

it('keeps a storm sent before in the text of a new warning, which replaces it', async () => {
  const wind = { user_id: USER, place_id: 1, kind: 'wind' };
  stubFetch([check()], { weather: () => Response.json(forecast(25)), claims: [wind] });
  await post();
  expect(JSON.parse(String(send.mock.calls[0]?.[1]))).toMatchObject({
    title: expect.stringContaining('thunderstorm') as string,
    body: 'Wind gusts up to 25 m/s.'
  });
  // Only the new one is confirmed.
  expect(send.mock.calls[0]?.[2]?.TTL).toBe(3 * HOUR);
  expect(called('finish_alerts')[0]?.body).toMatchObject({ delivered: [wind] });
});

it('loads the weather of a city once for everyone', async () => {
  stubFetch([check(), check({ places: [place(1), place(2, 49.84)] })]);
  await post();
  expect(called('/forecast').map(({ url }) => url.searchParams.get('latitude'))).toEqual([
    '50.45,49.84'
  ]);
});

it('checks a different part of the cities every hour when there are too many', async () => {
  const places = Array.from({ length: 300 }, (_, index) => place(index + 1, index / 10));
  stubFetch(chunk(places).map(part => check({ places: part })));
  const checked = async () => {
    calls = [];
    await post();
    return called('/forecast').flatMap(
      ({ url }) => url.searchParams.get('latitude')?.split(',') ?? []
    );
  };
  const first = await checked();
  vi.setSystemTime(NOW + HOUR * 1000);
  const second = await checked();
  expect(Math.max(first.length, second.length)).toBeLessThan(200);
  expect(new Set([...first, ...second]).size).toBe(300);
});

function chunk<T>(list: T[]): T[][] {
  return Array.from({ length: list.length / 5 }, (_, index) =>
    list.slice(index * 5, index * 5 + 5)
  );
}

it('forgets devices that are gone', async () => {
  stubFetch([check()]);
  send.mockRejectedValueOnce(refusal(410));
  expect(await (await post()).json()).toMatchObject({ sent: 1, gone: 1 });
  expect(called('finish_alerts')[0]?.body).toMatchObject({ gone_devices: [DEVICES[0]] });
});

it('lets a warning that reached nobody be tried again', async () => {
  stubFetch([check()]);
  send.mockRejectedValue(refusal(500));
  expect(await (await post()).json()).toMatchObject({ sent: 0, failed: 2 });
  expect(send).toHaveBeenCalledTimes(4);
  // Unconfirmed, so the next check takes it again.
  expect(called('finish_alerts')).toHaveLength(0);
});

it('tries once more only the device whose push service was busy', async () => {
  stubFetch([check()]);
  send.mockRejectedValueOnce(refusal(503));
  expect(await (await post()).json()).toMatchObject({ sent: 2, failed: 0 });
  const endpoints = send.mock.calls.map(([subscription]) => subscription.endpoint);
  expect(endpoints).toEqual([...DEVICES, DEVICES[0] ?? ''].map(id => device(id).endpoint));
});

it('confirms the other warnings when a push service never finishes its answer', async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  stubFetch([check()]);
  send.mockReturnValueOnce(new Promise(() => {}));
  const answer = post();
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
  await vi.advanceTimersByTimeAsync(10_000);
  expect(await (await answer).json()).toMatchObject({ sent: 1, failed: 1 });
  expect(called('finish_alerts')).toHaveLength(1);
});

it('tries again without a connection', async () => {
  stubFetch([check()]);
  send.mockRejectedValueOnce(Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }));
  expect(await (await post()).json()).toMatchObject({ sent: 2, failed: 0 });
});

it.each([
  ['refuses for good', refusal(400)],
  ['may have taken before a timeout', new Error('Socket timeout')]
])('does not repeat a warning that a push service %s', async (_name, error) => {
  stubFetch([check()]);
  send.mockRejectedValueOnce(error);
  expect(await (await post()).json()).toMatchObject({ sent: 1, failed: 1 });
  expect(send).toHaveBeenCalledTimes(2);
});

it('keeps a warning for an offline phone only until the quiet hours', async () => {
  const lifetimes = async (changes: object) => {
    send.mockClear();
    stubFetch([check(changes)]);
    await post();
    return send.mock.calls[0]?.[2]?.TTL;
  };
  expect(await lifetimes({})).toBe(3 * HOUR);
  expect(await lifetimes({ seconds_until_quiet: 1200 })).toBe(1200);
});

it('gives the time instead of "now" when the text may be read hours later', async () => {
  // During the storm; the wind comes after it.
  vi.setSystemTime(NOW + 4 * HOUR * 1000);
  const weather = forecast();
  weather.hourly.weather_code[7] = 95;
  weather.hourly.precipitation_probability[7] = 90;
  weather.hourly.wind_gusts_10m[14] = 25;
  stubFetch([check()], {
    weather: () => Response.json(weather),
    claims: [{ user_id: USER, place_id: 1, kind: 'wind' }]
  });
  await post();
  expect(JSON.parse(String(send.mock.calls[0]?.[1]))).toMatchObject({
    title: expect.stringMatching(/^City 1: thunderstorm around 7:00\sPM$/) as string,
    body: 'Wind gusts up to 25 m/s.'
  });
  expect(send.mock.calls[0]?.[2]?.TTL).toBe(3 * HOUR);

  // Alone it is of use for an hour.
  send.mockClear();
  weather.hourly.wind_gusts_10m[14] = 4;
  stubFetch([check()], { weather: () => Response.json(weather) });
  await post();
  expect(JSON.parse(String(send.mock.calls[0]?.[1]))).toMatchObject({
    title: 'City 1: thunderstorm now'
  });
  expect(send.mock.calls[0]?.[2]?.TTL).toBe(HOUR);
});

it('leaves out a person whose data is unusable, not everyone', async () => {
  const broken = { ...device(DEVICES[0] ?? ''), endpoint: 'not an address' };
  stubFetch([check({ devices: [broken] }), check()]);
  expect(await (await post()).json()).toMatchObject({ sent: 2 });
});

it('reports a forecast that could not be loaded', async () => {
  stubFetch([check()], { weather: () => new Response(null, { status: 429 }) });
  expect((await post()).status).toBe(502);
  expect(send).not.toHaveBeenCalled();
});

it('reports a database that does not answer', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(null, { status: 500 })))
  );
  expect((await post()).status).toBe(502);
});

describe('a test notification', () => {
  const { endpoint, p256dh, auth } = device(DEVICES[0] ?? '');
  const own = { endpoint, p256dh, auth };
  let minutes = 0;
  // Each test a minute later: the limit remembers the person.
  beforeEach(() => {
    minutes += 1;
    vi.setSystemTime(NOW + minutes * 60_000);
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
  });

  function stubPerson(user = () => Response.json({ id: USER })) {
    const fetchMock = vi.fn((input: string, _init?: RequestInit) =>
      Promise.resolve(
        input.endsWith('/auth/v1/user') ? user() : Response.json([{ endpoint: own.endpoint }])
      )
    );
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }
  const put = (body: unknown = { ...own, language: 'uk' }, headers: object = {}) =>
    PUT(
      new Request('https://skyhood.example/api/push-check', {
        method: 'PUT',
        headers: {
          Origin: 'https://skyhood.example',
          Authorization: 'Bearer user-token',
          ...headers
        },
        body: JSON.stringify(body)
      })
    );

  it('goes to the device that asks, once in a while', async () => {
    const fetchMock = stubPerson();
    expect((await put()).status).toBe(204);
    expect(send).toHaveBeenCalledTimes(1);
    const [subscription, payload] = send.mock.calls[0] ?? [];
    expect(subscription?.endpoint).toBe(own.endpoint);
    expect(JSON.parse(String(payload))).toMatchObject({ title: 'Пробне сповіщення', tag: 'test' });
    // Only the caller's devices are looked at, and no address of a device is in the request.
    const devices = String(fetchMock.mock.calls[1]?.[0]);
    expect(devices).toContain(`user_id=eq.${USER}`);
    expect(devices).not.toContain('fcm');
    // As the person, not with the secret key: that one may not read the table.
    const headers = new Headers(fetchMock.mock.calls[1]?.[1]?.headers);
    expect(headers.get('Authorization')).toBe('Bearer user-token');
    expect(headers.get('apikey')).toBe('publishable');

    expect((await put()).status).toBe(429);
    vi.setSystemTime(Date.now() + 20_000);
    expect((await put()).status).toBe(204);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('refuses other sites, guests, broken requests and devices of others', async () => {
    const fetchMock = stubPerson(() => new Response(null, { status: 401 }));
    expect((await put(undefined, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await put(undefined, { Authorization: '' })).status).toBe(401);
    expect((await put({ ...own, p256dh: 'x' })).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    expect((await put()).status).toBe(401);

    stubPerson();
    const other = await put({ ...own, endpoint: 'https://internal.example/x' });
    expect(other.status).toBe(404);
    expect(send).not.toHaveBeenCalled();
  });

  it('says when it was not sent', async () => {
    stubPerson();
    send.mockRejectedValueOnce(refusal(400));
    expect((await put()).status).toBe(502);
    // The next try needs no waiting: nothing came of the first one.
    send.mockRejectedValueOnce(refusal(410));
    expect((await put()).status).toBe(410);
    expect((await put()).status).toBe(204);
  });
});
