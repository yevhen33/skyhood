// Vercel Function: takes a feedback or idea form submission. With Supabase set it is stored for the
// admin panel (#174), where it is deleted after 90 days unless an admin keeps it, and the owner gets
// only a notice by email, without the message. Without Supabase, or if storing fails, the message is
// emailed in full through Resend. Submitted values are never logged.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import { countMessage, visitorOf } from '../src/lib/contactLimit.js';
import { contactRequestSchema, type ContactRequest } from '../src/lib/contactSchema.js';
import { isSameOrigin } from '../src/lib/sameOrigin.js';

const RESEND_URL = 'https://api.resend.com/emails';
// Everything must fit well within the 15 s the browser waits (src/api/contact.ts): a visitor who sees
// an error sends the message again.
const TOTAL_TIMEOUT_MS = 12_000;
const SEND_TIMEOUT_MS = 8000;
// If the database is slower than this, the message may be both stored and emailed in full: better
// twice than lost.
const STORE_TIMEOUT_MS = 5000;
// Room for the longest valid form in any script, JSON-escaped.
const MAX_BODY_BYTES = 20_000;
// Works without a verified domain, but only delivers to the Resend account's own address.
const DEFAULT_FROM = 'Skyhood <onboarding@resend.dev>';

type ContactErrorCode =
  | 'forbidden'
  | 'unsupported_type'
  | 'too_large'
  | 'invalid'
  | 'too_many'
  | 'not_configured'
  | 'send_failed';

function json(
  body: { ok: true } | { error: ContactErrorCode },
  status: number,
  headers: Record<string, string> = {}
): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

/** When the database refuses: it doesn't say for how long. */
const DEFAULT_WAIT_SECONDS = 3600;

const tooMany = (waitSeconds: number) =>
  json({ error: 'too_many' }, 429, { 'Retry-After': String(waitSeconds) });

/** One on Vercel; another number for a host with more proxies in front, or none. */
function trustedProxies(): number {
  const value = process.env.CONTACT_TRUSTED_PROXIES;
  return value && /^\d$/.test(value) ? Number(value) : 1;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // Not JSON: undefined never matches the schema, so it's answered as invalid input.
    return undefined;
  }
}

/** One line, so a crafted name can't add fake "Email:" lines to the message. */
const singleLine = (value: string) => value.replace(/\s+/g, ' ');

export function composeEmail(submission: ContactRequest) {
  const name = `Name: ${singleLine(submission.name)}`;
  if (submission.kind === 'idea') {
    return { subject: 'Skyhood: new idea', text: `${name}\n\n${submission.idea}` };
  }
  const { email, rating, message } = submission;
  return {
    subject: `Skyhood: new feedback (${rating})`,
    text: `${name}\nEmail: ${email}\nRating: ${rating}\n\n${message || '(no message)'}`,
    reply_to: email
  };
}

/** The row of public.contact_messages: only what the form asked for. */
export function toStoredMessage(submission: ContactRequest) {
  if (submission.kind === 'idea') {
    return {
      kind: 'idea',
      name: submission.name,
      email: null,
      rating: null,
      body: submission.idea
    };
  }
  const { name, email, rating, message } = submission;
  return { kind: 'feedback', name, email, rating, body: message || null };
}

type StoreResult = 'stored' | 'too_many' | 'failed';

async function storeMessage(
  submission: ContactRequest,
  url: string,
  secretKey: string
): Promise<StoreResult> {
  try {
    const response = await fetch(`${url}/rest/v1/contact_messages`, {
      method: 'POST',
      headers: { apikey: secretKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(toStoredMessage(submission)),
      signal: AbortSignal.timeout(STORE_TIMEOUT_MS)
    });
    if (response.ok) return 'stored';
    // Status only, as for the email.
    console.error('Storing the contact message failed, status', response.status);
    return response.status === 429 ? 'too_many' : 'failed';
  } catch (error) {
    console.error('Storing the contact message failed', error);
    return 'failed';
  }
}

/** The email when the message itself is in the database: nothing the visitor wrote. */
export function composeNotice(kind: ContactRequest['kind'], adminUrl: string | undefined) {
  const what = kind === 'idea' ? 'idea' : 'feedback';
  const where = adminUrl ? `${adminUrl.replace(/\/$/, '')}/messages` : 'the admin panel';
  return {
    subject: `Skyhood: new ${what}`,
    text: `A new ${what} message is waiting in ${where}.`
  };
}

type Email = ReturnType<typeof composeEmail> | ReturnType<typeof composeNotice>;

async function sendEmail(
  email: Email,
  apiKey: string,
  to: string,
  timeoutMs: number
): Promise<boolean> {
  try {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        // Resend rejects requests without it.
        'User-Agent': 'contact-form/1.0'
      },
      body: JSON.stringify({
        from: process.env.CONTACT_EMAIL_FROM || DEFAULT_FROM,
        to: [to],
        ...email
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });
    // Status only: the provider's error text can quote email addresses.
    if (!response.ok) console.error('Contact email was rejected, status', response.status);
    return response.ok;
  } catch (error) {
    console.error('Contact email request failed', error);
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return json({ error: 'forbidden' }, 403);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) {
    return json({ error: 'unsupported_type' }, 415);
  }
  if (Number(request.headers.get('Content-Length')) > MAX_BODY_BYTES) {
    return json({ error: 'too_large' }, 413);
  }
  const body = await request.text();
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) return json({ error: 'too_large' }, 413);

  const submission = contactRequestSchema.safeParse(parseJson(body));
  if (!submission.success) return json({ error: 'invalid' }, 400);

  const {
    RESEND_API_KEY: apiKey,
    CONTACT_EMAIL_TO: to,
    VITE_SUPABASE_URL: url,
    SUPABASE_SECRET_KEY: secretKey
  } = process.env;
  const canEmail = Boolean(apiKey && to);
  const canStore = Boolean(url && secretKey);
  if (!canEmail && !canStore) {
    console.error('Contact form is off: set RESEND_API_KEY and CONTACT_EMAIL_TO, or Supabase');
    return json({ error: 'not_configured' }, 503);
  }

  const count = countMessage(visitorOf(request.headers, trustedProxies()));
  if (!count.accepted) return tooMany(count.waitSeconds);

  const startedAt = Date.now();
  const result = url && secretKey ? await storeMessage(submission.data, url, secretKey) : 'failed';
  // Not emailed instead: the limit of the database is there to stop a flood.
  if (result === 'too_many') {
    count.release();
    return tooMany(DEFAULT_WAIT_SECONDS);
  }
  const stored = result === 'stored';
  // A stored message is announced without its content; otherwise the email is the only copy.
  const email = stored
    ? composeNotice(submission.data.kind, process.env.SKYHOOD_ADMIN_URL)
    : composeEmail(submission.data);
  const left = Math.max(0, TOTAL_TIMEOUT_MS - (Date.now() - startedAt));
  const sent =
    apiKey && to ? await sendEmail(email, apiKey, to, Math.min(left, SEND_TIMEOUT_MS)) : false;
  if (sent || stored) return json({ ok: true }, 200);
  count.release();
  return json({ error: 'send_failed' }, 502);
}
