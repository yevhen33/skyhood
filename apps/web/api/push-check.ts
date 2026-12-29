// Vercel Function: sends push warnings about dangerous weather (#74). The database calls it every hour
// (private.request_alert_check). Its log has only counts and statuses, nothing about people.
// PUT sends a test notification to the caller's own device. It isn't a function of its own because the
// free plan of Vercel allows 12.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import { createHash } from 'node:crypto';
import { sendNotification, WebPushError } from 'web-push';
import * as z from 'zod/mini';
import { DEFAULT_LANGUAGE, LANGUAGES } from '../src/i18n/languages.js';
import { ALERT_MESSAGES } from '../src/i18n/messages/alerts.js';
import { composeNotification, type AlertNotification } from '../src/lib/alertMessage.js';
import { isSameOrigin } from '../src/lib/sameOrigin.js';
import { bearerToken, findCaller } from './_caller.js';
import { hasJobSecret } from './_jobSecret.js';
import {
  ALERT_KINDS,
  chooseAlerts,
  findAlerts,
  type AlertKind,
  type WeatherAlert
} from '../src/lib/weatherAlerts.js';

const DATABASE_TIMEOUT_MS = 10_000;
const FORECAST_TIMEOUT_MS = 10_000;
const PUSH_TIMEOUT_MS = 8000;
/** Before the second try, for push services that didn't take a warning at once. */
const RETRY_AFTER_MS = 1000;
/** Open-Meteo takes several cities in one request, but counts each of them. */
const PLACES_PER_REQUEST = 50;
/** About so many an hour: 4,800 of the 10,000 free requests a day. */
const MAX_PLACES = 200;
const SENT_AT_ONCE = 50;
/** How long a push service keeps a warning for a phone that is offline, seconds. */
const MAX_TIME_TO_LIVE = 3 * 60 * 60;
/** A warning is no use longer than this after the danger starts. */
const USEFUL_AFTER_START = 60 * 60;
/** With the two days ahead that is 14 days, the most that counts as one request. */
const PAST_DAYS = 12;
const HOUR_MS = 60 * 60 * 1000;
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
/** Push services want an address to turn to if something goes wrong. */
const CONTACT = 'https://skyhood.app';

const NO_STORE = { 'Cache-Control': 'no-store' };

const checkSchema = z.object({
  user_id: z.uuid(),
  kinds: z.array(z.enum(ALERT_KINDS)),
  language: z.enum(LANGUAGES),
  temperature_unit: z.enum(['celsius', 'fahrenheit']),
  wind_unit: z.enum(['ms', 'kmh', 'mph']),
  seconds_until_quiet: z.nullable(z.number()),
  places: z.array(
    z.object({ id: z.number(), name: z.string(), latitude: z.number(), longitude: z.number() })
  ),
  devices: z.array(
    z.object({ id: z.uuid(), endpoint: z.url(), p256dh: z.string(), auth: z.string() })
  )
});
type Check = z.infer<typeof checkSchema>;
type Device = Check['devices'][number];
type Coordinates = Pick<Check['places'][number], 'latitude' | 'longitude'>;

const claimsSchema = z.array(
  z.object({ user_id: z.uuid(), place_id: z.number(), kind: z.enum(ALERT_KINDS) })
);
type Claim = z.infer<typeof claimsSchema>[number];

const valuesSchema = z.array(z.nullable(z.number()));
const forecastSchema = z.object({
  utc_offset_seconds: z.number(),
  hourly: z.object({
    time: z.array(z.number()),
    temperature_2m: valuesSchema,
    weather_code: valuesSchema,
    precipitation_probability: valuesSchema,
    precipitation: valuesSchema,
    wind_gusts_10m: valuesSchema
  })
});
type ForecastResponse = z.infer<typeof forecastSchema>;

interface PlaceWeather {
  utcOffset: number;
  alerts: WeatherAlert[];
}

interface Message {
  timeToLive: number;
  notification: AlertNotification;
  devices: Device[];
  claims: Claim[];
}

/** `busy`: surely not taken, so another try can't bring it twice. */
type Delivery = 'sent' | 'gone' | 'busy' | 'failed';

function chunks<T>(list: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, index) =>
    list.slice(index * size, (index + 1) * size)
  );
}

const placeKey = ({ latitude, longitude }: Coordinates) => `${latitude},${longitude}`;

/** One person's unusable data leaves out only that person. */
function parseChecks(data: unknown): Check[] {
  const results = z
    .array(z.unknown())
    .parse(data)
    .map(item => checkSchema.safeParse(item));
  const unusable = results.filter(result => !result.success).length;
  if (unusable > 0) console.error(`Weather warnings: ${unusable} people with unusable data`);
  return results.flatMap(result => (result.success ? result.data : []));
}

/**
 * Each city once. When there are too many, a different part of them every hour. The part of a city
 * doesn't depend on the other cities: they change as people enter and leave their quiet hours. The
 * number of parts doubles, so a city keeps its turn when it changes.
 */
function placesToCheck(checks: Check[], now: number): Coordinates[] {
  const places = new Map<string, Coordinates>();
  for (const place of checks.flatMap(check => check.places)) places.set(placeKey(place), place);
  if (places.size <= MAX_PLACES) return [...places.values()];

  const parts = 2 ** Math.ceil(Math.log2(places.size / MAX_PLACES));
  console.warn(`Weather warnings: ${places.size} cities, each checked every ${parts} hours`);
  const turn = Math.floor(now / HOUR_MS) % parts;
  return [...places]
    .filter(([key]) => createHash('sha256').update(key).digest().readUInt32BE() % parts === turn)
    .map(([, place]) => place);
}

async function fetchForecasts(places: Coordinates[]): Promise<ForecastResponse[]> {
  const query = new URLSearchParams({
    latitude: places.map(place => place.latitude).join(','),
    longitude: places.map(place => place.longitude).join(','),
    hourly: 'temperature_2m,weather_code,precipitation_probability,precipitation,wind_gusts_10m',
    past_days: String(PAST_DAYS),
    forecast_days: '2',
    timezone: 'auto',
    timeformat: 'unixtime',
    wind_speed_unit: 'ms'
  });
  const response = await fetch(`${FORECAST_URL}?${query}`, {
    signal: AbortSignal.timeout(FORECAST_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Open-Meteo answered with status ${response.status}`);
  const data: unknown = await response.json();
  // A single city comes without the list around it.
  const forecasts = z.array(forecastSchema).parse(Array.isArray(data) ? data : [data]);
  if (forecasts.length !== places.length) throw new Error('Open-Meteo left out some cities');
  return forecasts;
}

/** Cities whose forecast can't be loaded are left out: the next check is in an hour. */
async function loadWeather(
  places: Coordinates[],
  now: number
): Promise<{ weather: Map<string, PlaceWeather>; isComplete: boolean }> {
  const weather = new Map<string, PlaceWeather>();
  let isComplete = true;
  await Promise.all(
    chunks(places, PLACES_PER_REQUEST).map(async part => {
      try {
        const forecasts = await fetchForecasts(part);
        for (const [index, place] of part.entries()) {
          const forecast = forecasts[index];
          if (!forecast) continue;
          const { hourly } = forecast;
          weather.set(placeKey(place), {
            utcOffset: forecast.utc_offset_seconds,
            alerts: findAlerts(
              {
                time: hourly.time,
                temperature: hourly.temperature_2m,
                weatherCode: hourly.weather_code,
                precipitationProbability: hourly.precipitation_probability,
                precipitation: hourly.precipitation,
                gusts: hourly.wind_gusts_10m
              },
              now / 1000
            )
          });
        }
      } catch (error) {
        isComplete = false;
        console.error('Loading forecasts for the weather warnings failed', error);
      }
    })
  );
  return { weather, isComplete };
}

function wantedAlerts(check: Check, place: Coordinates, weather: Map<string, PlaceWeather>) {
  const alerts = weather.get(placeKey(place))?.alerts ?? [];
  return chooseAlerts(alerts, check.kinds);
}

function timeToLive(check: Check, alert: WeatherAlert, now: number): number {
  const untilStart = alert.startsAt === null ? 0 : alert.startsAt - now / 1000;
  return Math.floor(
    Math.min(
      MAX_TIME_TO_LIVE,
      untilStart + USEFUL_AFTER_START,
      check.seconds_until_quiet ?? MAX_TIME_TO_LIVE
    )
  );
}

/** A phone that was offline may show the text hours later, when "now" would be wrong. */
function withoutNow(alerts: WeatherAlert[], now: number): WeatherAlert[] {
  const thisHour = Math.floor(now / HOUR_MS) * (HOUR_MS / 1000);
  return alerts.map(alert => ({ ...alert, startsAt: alert.startsAt ?? thisHour }));
}

function toMessages(
  checks: Check[],
  weather: Map<string, PlaceWeather>,
  claims: Claim[],
  now: number
): Message[] {
  const claimKey = (user: string, place: number, kind: AlertKind) => `${user} ${place} ${kind}`;
  const claimed = new Set(claims.map(claim => claimKey(claim.user_id, claim.place_id, claim.kind)));

  return checks.flatMap(check =>
    check.places.flatMap(place => {
      const found = wantedAlerts(check, place, weather);
      const fresh = found.filter(({ kind }) =>
        claimed.has(claimKey(check.user_id, place.id, kind))
      );
      if (fresh.length === 0) return [];
      const lifetime = Math.max(...fresh.map(alert => timeToLive(check, alert, now)));
      // Something new decides whether to send. The text has all the dangers: it replaces the last
      // notification about the city, which may be about a storm that is still ahead.
      const [worst, ...others] = lifetime > USEFUL_AFTER_START ? withoutNow(found, now) : found;
      if (!worst) return [];
      const notification = composeNotification(
        {
          id: place.id,
          name: place.name,
          utcOffset: weather.get(placeKey(place))?.utcOffset ?? 0
        },
        [worst, ...others],
        {
          language: check.language,
          temperatureUnit: check.temperature_unit,
          windUnit: check.wind_unit
        }
      );
      return {
        notification,
        timeToLive: lifetime,
        devices: check.devices,
        claims: fresh.map(({ kind }) => ({
          user_id: check.user_id,
          place_id: place.id,
          kind
        }))
      };
    })
  );
}

interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

/**
 * web-push never settles when the connection closes in the middle of an answer, and one such push
 * service would hold up everyone's warnings.
 */
async function withTimeout(sending: Promise<unknown>): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('No whole answer')), PUSH_TIMEOUT_MS + 1000);
  });
  try {
    await Promise.race([sending, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

const NOT_CONNECTED = ['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED'];
const isNotConnected = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && NOT_CONNECTED.includes(String(error.code));

async function deliver(
  { endpoint, p256dh, auth }: Omit<Device, 'id'>,
  { notification, timeToLive }: Pick<Message, 'notification' | 'timeToLive'>,
  keys: VapidKeys
): Promise<Delivery> {
  try {
    await withTimeout(
      sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(notification), {
        vapidDetails: { subject: CONTACT, ...keys },
        TTL: timeToLive,
        urgency: 'high',
        timeout: PUSH_TIMEOUT_MS
      })
    );
    return 'sent';
  } catch (error) {
    if (error instanceof WebPushError) {
      if (error.statusCode === 404 || error.statusCode === 410) return 'gone';
      // Not the error itself: it holds the address of the browser.
      console.error('A push service refused a warning, status', error.statusCode);
      return error.statusCode === 429 || error.statusCode >= 500 ? 'busy' : 'failed';
    }
    console.error('Sending a warning failed', error instanceof Error ? error.message : '');
    // After a timeout the push service may have taken it.
    return isNotConnected(error) ? 'busy' : 'failed';
  }
}

async function sendAll(messages: Message[], keys: VapidKeys) {
  const jobs = messages.flatMap(message => message.devices.map(device => ({ message, device })));
  const reached = new Set<Message>();
  const gone = new Set<string>();
  const counts = { sent: 0, gone: 0, failed: 0 };

  /** Returns the ones to try again. */
  const send = async (list: typeof jobs) => {
    const busy: typeof jobs = [];
    for (const part of chunks(list, SENT_AT_ONCE)) {
      await Promise.all(
        part.map(async job => {
          const result = await deliver(job.device, job.message, keys);
          if (result === 'busy') {
            busy.push(job);
            return;
          }
          counts[result] += 1;
          if (result === 'sent') reached.add(job.message);
          if (result === 'gone') gone.add(job.device.id);
        })
      );
    }
    return busy;
  };

  // One device that got the warning confirms it for all of them, so the others get a second try now.
  const busy = await send(jobs);
  if (busy.length > 0) {
    await new Promise(resolve => setTimeout(resolve, RETRY_AFTER_MS));
    counts.failed += (await send(busy)).length;
  }

  const delivered = [...reached].flatMap(({ claims }) => claims);
  return { counts, delivered, gone: [...gone] };
}

/** Calls one of the functions that only the secret key may use. */
async function callDatabase(
  url: string,
  secretKey: string,
  name: 'list_alert_checks' | 'claim_alerts' | 'finish_alerts',
  parameters: object = {}
): Promise<unknown> {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: secretKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(parameters),
    signal: AbortSignal.timeout(DATABASE_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`${name} failed with status ${response.status}`);
  return response.status === 204 ? null : response.json();
}

export async function POST(request: Request): Promise<Response> {
  const {
    VITE_SUPABASE_URL: url,
    SUPABASE_SECRET_KEY: secretKey,
    VITE_VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    PUSH_CHECK_SECRET: checkSecret
  } = process.env;
  if (!url || !secretKey || !publicKey || !privateKey || !checkSecret) {
    console.error(
      'Weather warnings are off: set the Supabase, VAPID and PUSH_CHECK_SECRET variables'
    );
    return Response.json({ error: 'not_configured' }, { status: 503, headers: NO_STORE });
  }
  if (!hasJobSecret(request, checkSecret)) {
    return Response.json({ error: 'unauthorized' }, { status: 401, headers: NO_STORE });
  }

  try {
    const now = Date.now();
    const checks = parseChecks(await callDatabase(url, secretKey, 'list_alert_checks'));
    const places = placesToCheck(checks, now);
    const { weather, isComplete } = await loadWeather(places, now);

    const found = checks.flatMap(check =>
      check.places.flatMap(place =>
        wantedAlerts(check, place, weather).map(({ kind, startsAt }) => ({
          user_id: check.user_id,
          place_id: place.id,
          kind,
          starts_at: startsAt === null ? null : new Date(startsAt * 1000).toISOString()
        }))
      )
    );
    const claims =
      found.length === 0
        ? []
        : claimsSchema.parse(await callDatabase(url, secretKey, 'claim_alerts', { alerts: found }));
    const { counts, delivered, gone } = await sendAll(toMessages(checks, weather, claims, now), {
      publicKey,
      privateKey
    });
    if (delivered.length > 0 || gone.length > 0) {
      const finish = () =>
        callDatabase(url, secretKey, 'finish_alerts', { delivered, gone_devices: gone });
      // Without it the same warnings would go out again in an hour.
      await finish().catch(finish);
    }
    return Response.json(
      { places: places.length, ...counts },
      { status: isComplete ? 200 : 502, headers: NO_STORE }
    );
  } catch (error) {
    console.error('Checking the weather for warnings failed', error);
    return Response.json({ error: 'check_failed' }, { status: 502, headers: NO_STORE });
  }
}

const TEST_EVERY_MS = 20_000;
/** Seconds. Later it would only puzzle. */
const TEST_TIME_TO_LIVE = 5 * 60;
/** When each device last got one. In memory only: it slows down one who keeps pressing the button. */
const lastTests = new Map<string, number>();

function isTooSoon(endpoint: string, now: number): boolean {
  for (const [key, at] of lastTests) if (at <= now - TEST_EVERY_MS) lastTests.delete(key);
  if (lastTests.has(endpoint)) return true;
  lastTests.set(endpoint, now);
  return false;
}

// The browser knows its own keys. The server can't read them for one person, only for the hourly check.
const testSchema = z.object({
  endpoint: z.url(),
  p256dh: z.string().check(z.regex(/^[\w-]{87}$/)),
  auth: z.string().check(z.regex(/^[\w-]{22}$/)),
  language: z.catch(z.enum(LANGUAGES), DEFAULT_LANGUAGE)
});

/**
 * Asks as the person, whose rights end at their own devices. The address isn't part of the question:
 * it would end up in the database's log of requests.
 */
async function hasDevice(
  url: string,
  key: string,
  token: string,
  person: string,
  endpoint: string
): Promise<boolean> {
  const query = new URLSearchParams({ user_id: `eq.${person}`, select: 'endpoint' });
  const response = await fetch(`${url}/rest/v1/push_devices?${query}`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(DATABASE_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Loading the devices failed with status ${response.status}`);
  const devices = z.array(z.object({ endpoint: z.string() })).parse(await response.json());
  return devices.some(device => device.endpoint === endpoint);
}

/** A test notification for one device of the caller, sent the same way as a warning. */
export async function PUT(request: Request): Promise<Response> {
  const failure = (error: string, status: number) =>
    Response.json({ error }, { status, headers: NO_STORE });
  if (!isSameOrigin(request)) return failure('forbidden', 403);
  const token = bearerToken(request);
  if (!token) return failure('unauthorized', 401);

  const {
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    VITE_VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey
  } = process.env;
  if (!url || !publishableKey || !publicKey || !privateKey) {
    return failure('not_configured', 503);
  }

  try {
    const body = testSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return failure('invalid', 400);
    const caller = await findCaller(url, publishableKey, token);
    if (!caller) return failure('unauthorized', 401);

    const { language, ...device } = body.data;
    // Otherwise anybody could make the server call any address.
    if (!(await hasDevice(url, publishableKey, token, caller.id, device.endpoint))) {
      return failure('unknown_device', 404);
    }
    if (isTooSoon(device.endpoint, Date.now())) return failure('too_many', 429);
    const { title, body: text } = ALERT_MESSAGES[language].test;
    const result = await deliver(
      device,
      {
        notification: { title, body: text, url: '/account/settings', tag: 'test' },
        timeToLive: TEST_TIME_TO_LIVE
      },
      { publicKey, privateKey }
    );
    if (result === 'sent') return new Response(null, { status: 204, headers: NO_STORE });
    lastTests.delete(device.endpoint);
    return result === 'gone' ? failure('gone', 410) : failure('not_sent', 502);
  } catch (error) {
    console.error('Sending a test notification failed', error);
    return failure('not_sent', 502);
  }
}
