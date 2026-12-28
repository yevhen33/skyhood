// How many messages the contact forms accept. Used by api/contact.ts: keep it free of app imports,
// Vercel runs the functions as unbundled ESM.
//
// Kept in memory only, so the visitor's address is never stored. A host can run several copies of
// the function or restart it; with Supabase, the total is also limited in the database
// (private.limit_contact_messages).

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

interface Limit {
  max: number;
  periodMs: number;
}

/** For one visitor. The day is far below the totals: nobody can use them up alone. */
const VISITOR_LIMITS: Limit[] = [
  { max: 5, periodMs: 10 * MINUTE_MS },
  { max: 8, periodMs: DAY_MS }
];
/** For everyone together. The day stays under the 100 emails of Resend's free plan. */
const TOTAL_LIMITS: Limit[] = [
  { max: 20, periodMs: HOUR_MS },
  { max: 80, periodMs: DAY_MS }
];
/** Attempts that failed on our side don't count above, but can't go on forever either. */
const VISITOR_ATTEMPTS: Limit = { max: 15, periodMs: 10 * MINUTE_MS };
const TOTAL_ATTEMPTS: Limit = { max: 100, periodMs: HOUR_MS };

interface Attempt {
  visitor: string | undefined;
  at: number;
  hasFailed: boolean;
}

/** Oldest first. */
let attempts: Attempt[] = [];

/** The first half of an IPv6 address: one connection usually has all addresses of the other half. */
function ipv6Network(address: string): string {
  const [start = '', end] = address.toLowerCase().split('::');
  const head = start ? start.split(':') : [];
  const tail = end ? end.split(':') : [];
  const zeros = end === undefined ? 0 : Math.max(0, 8 - head.length - tail.length);
  return [...head, ...Array<string>(zeros).fill('0'), ...tail]
    .slice(0, 4)
    .map(group => group.replace(/^0+(?=.)/, ''))
    .join(':');
}

/**
 * Undefined when the host doesn't tell: then only the total is limited. `proxies` is how many of our
 * own stand in front of the function, one on Vercel. Each adds the address it was called from at the
 * end of the header; what is before those can be made up.
 */
export function visitorOf(headers: Headers, proxies = 1): string | undefined {
  if (proxies < 1) return undefined;
  const entry = headers.get('X-Forwarded-For')?.split(',').at(-proxies)?.trim();
  if (!entry) return undefined;
  // Some hosts add the port: "203.0.113.7:51234", "[2001:db8::1]:443".
  const address =
    /^\[([^\]]+)\](?::\d+)?$/.exec(entry)?.[1] ?? entry.replace(/^([\d.]+):\d+$/, '$1');
  const mapped = /^::ffff:(\d+(?:\.\d+){3})$/i.exec(address)?.[1];
  if (mapped) return mapped;
  return address.includes(':') ? ipv6Network(address) : address;
}

function forgetOld(now: number): void {
  attempts = attempts.filter(({ at }) => at > now - DAY_MS);
}

/** How long until there is room again; 0 when there is. */
function waitFor(times: number[], { max, periodMs }: Limit, now: number): number {
  const blocking = times.at(-max);
  return blocking === undefined ? 0 : Math.max(0, blocking + periodMs - now);
}

type CountResult =
  | { accepted: true; /** Nothing was sent: it doesn't count. */ release: () => void }
  | { accepted: false; waitSeconds: number };

/** Makes room for a message, or says how long to wait when there have been too many. */
export function countMessage(visitor: string | undefined, now = Date.now()): CountResult {
  forgetOld(now);
  const own = visitor === undefined ? [] : attempts.filter(item => item.visitor === visitor);
  const all = (items: Attempt[]) => items.map(({ at }) => at);
  const sent = (items: Attempt[]) => all(items.filter(({ hasFailed }) => !hasFailed));
  const waitMs = Math.max(
    waitFor(all(own), VISITOR_ATTEMPTS, now),
    waitFor(all(attempts), TOTAL_ATTEMPTS, now),
    ...VISITOR_LIMITS.map(limit => waitFor(sent(own), limit, now)),
    ...TOTAL_LIMITS.map(limit => waitFor(sent(attempts), limit, now))
  );
  if (waitMs > 0) return { accepted: false, waitSeconds: Math.ceil(waitMs / 1000) };

  const attempt: Attempt = { visitor, at: now, hasFailed: false };
  attempts.push(attempt);
  // Also when nobody writes again: the privacy page promises to forget the address.
  const timer: unknown = setTimeout(() => forgetOld(Date.now()), DAY_MS);
  // In Node a waiting timer would keep the process from ending.
  if (typeof timer === 'object' && timer !== null && 'unref' in timer) {
    (timer as { unref: () => void }).unref();
  }
  return {
    accepted: true,
    release: () => {
      attempt.hasFailed = true;
    }
  };
}

/** For tests. */
export const rememberedAttempts = (): number => attempts.length;

/** For tests. */
export function forgetMessages(): void {
  attempts = [];
}
