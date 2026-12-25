// Vercel Function for the caller's own account. DELETE deletes it: the database removes everything
// that belongs to it (on delete cascade). POST sends the welcome email after the first sign-in.
// Both emails are extras: without them the account works the same. Nothing about the person is logged.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import { waitUntil } from '@vercel/functions';
import * as z from 'zod/mini';
import { DEFAULT_LANGUAGE, isLanguage, type Language } from '../src/i18n/languages.js';
import { composeDeleted, composeWelcome } from '../src/lib/accountEmail.js';
import { isRestricted } from '../src/lib/accountRestriction.js';
import { isSameOrigin } from '../src/lib/sameOrigin.js';
import { sendEmail, type EmailContent } from '../src/lib/sendEmail.js';

/** Three steps: together less than the app waits for (DELETE_TIMEOUT_MS in src/api/account.ts). */
const TIMEOUT_MS = 4500;
const EMAIL_TIMEOUT_MS = 4000;
/** Older accounts aren't welcomed any more, and Resend remembers an idempotency key this long. */
const WELCOME_WITHIN_MS = 24 * 60 * 60 * 1000;

type AccountErrorCode =
  | 'forbidden'
  | 'unauthorized'
  | 'not_configured'
  | 'restricted'
  | 'reported'
  | 'delete_failed'
  | 'welcome_failed';

const userSchema = z.object({
  id: z.uuid(),
  email: z.optional(z.string()),
  created_at: z.optional(z.string())
});
type Caller = z.infer<typeof userSchema>;

const accessSchema = z.array(
  z.object({ status: z.string(), suspended_until: z.nullable(z.string()) })
);

const NO_STORE = { 'Cache-Control': 'no-store' };

function failure(error: AccountErrorCode, status: number): Response {
  return Response.json({ error }, { status, headers: NO_STORE });
}

/** Asks Supabase who the token belongs to. The id never comes from the request itself. */
async function findCaller(url: string, key: string, token: string): Promise<Caller | null> {
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`Checking the token failed with status ${response.status}`);
  return userSchema.parse(await response.json());
}

/**
 * Whether the account is suspended or banned. Deleting it then would let the person sign up again
 * with a clean record and take the reports about them along: they wait until it ends.
 */
async function isCallerRestricted(url: string, secretKey: string, id: string): Promise<boolean> {
  const query = new URLSearchParams({ user_id: `eq.${id}`, select: 'status,suspended_until' });
  const response = await fetch(`${url}/rest/v1/user_access?${query}`, {
    headers: { apikey: secretKey },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Checking the account failed with status ${response.status}`);
  const [access] = accessSchema.parse(await response.json());
  // No row: a half-deleted account, nothing left to protect.
  return access ? isRestricted(access) : false;
}

/** Whether moderators still have a report about the person to decide on: it would be deleted too. */
async function hasOpenReport(url: string, secretKey: string, id: string): Promise<boolean> {
  const response = await fetch(`${url}/rest/v1/rpc/deletion_waits`, {
    method: 'POST',
    headers: { apikey: secretKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ person: id }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Checking the reports failed with status ${response.status}`);
  return z.boolean().parse(await response.json());
}

async function deleteUser(url: string, secretKey: string, id: string): Promise<void> {
  const response = await fetch(`${url}/auth/v1/admin/users/${id}`, {
    method: 'DELETE',
    headers: { apikey: secretKey },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  // 404: a repeated request after the first one succeeded.
  if (!response.ok && response.status !== 404) {
    throw new Error(`Deleting failed with status ${response.status}`);
  }
}

/** Null without a sender on our own domain: Resend's test sender reaches only the site's owner. */
function emailSender(): { apiKey: string; from: string } | null {
  const { RESEND_API_KEY: apiKey, CONTACT_EMAIL_FROM: from } = process.env;
  return apiKey && from ? { apiKey, from } : null;
}

async function emailCaller(
  caller: Caller,
  kind: 'welcome' | 'deleted',
  email: EmailContent
): Promise<boolean> {
  const sender = emailSender();
  if (!sender || !caller.email) return false;
  return sendEmail(email, {
    ...sender,
    to: caller.email,
    timeoutMs: EMAIL_TIMEOUT_MS,
    idempotencyKey: `${kind}/${caller.id}`
  });
}

/** False when it was claimed before: the email has been sent, or another tab is sending it. */
async function claimWelcome(
  url: string,
  secretKey: string,
  id: string,
  language: Language
): Promise<boolean> {
  const response = await fetch(`${url}/rest/v1/welcome_emails`, {
    method: 'POST',
    headers: { apikey: secretKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ user_id: id, language }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (response.status === 409) return false;
  if (!response.ok) throw new Error(`Claiming the email failed with status ${response.status}`);
  return true;
}

/**
 * The app asks again at its next start. Safe even if the claim was another tab's: the idempotency key
 * keeps it to one email.
 */
async function releaseWelcome(url: string, secretKey: string, id: string): Promise<void> {
  const response = await fetch(`${url}/rest/v1/welcome_emails?user_id=eq.${id}`, {
    method: 'DELETE',
    headers: { apikey: secretKey },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Releasing the email failed with status ${response.status}`);
}

function bearerToken(request: Request): string | undefined {
  return /^Bearer (\S+)$/.exec(request.headers.get('Authorization') ?? '')?.[1];
}

/** The language of the interface, for the email. */
function languageOf(request: Request): Language {
  const language = new URL(request.url).searchParams.get('language');
  return isLanguage(language) ? language : DEFAULT_LANGUAGE;
}

const done = () => new Response(null, { status: 204, headers: NO_STORE });

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return failure('forbidden', 403);
  const token = bearerToken(request);
  if (!token) return failure('unauthorized', 401);

  const {
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SECRET_KEY: secretKey,
    VAPID_PRIVATE_KEY: vapidKey
  } = process.env;
  // Not an error: a site without a verified domain just sends no emails.
  if (!url || !publishableKey || !secretKey || !emailSender()) return done();

  let claimingId: string | undefined;
  try {
    const caller = await findCaller(url, publishableKey, token);
    if (!caller) return failure('unauthorized', 401);
    const age = Date.now() - Date.parse(caller.created_at ?? '');
    // Also false when the date is missing.
    const isNew = age < WELCOME_WITHIN_MS;
    if (!caller.email || !isNew) return done();
    claimingId = caller.id;
    if (!(await claimWelcome(url, secretKey, caller.id, languageOf(request)))) return done();

    const email = composeWelcome(new URL(request.url).origin, languageOf(request), !!vapidKey);
    if (await emailCaller(caller, 'welcome', email)) return done();
  } catch (error) {
    console.error('Welcoming a new account failed', error);
  }
  // Also when claiming failed: the row may have been written although the answer was lost.
  if (claimingId) {
    await releaseWelcome(url, secretKey, claimingId).catch((error: unknown) =>
      console.error('Releasing the welcome email failed', error)
    );
  }
  return failure('welcome_failed', 502);
}

export async function DELETE(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return failure('forbidden', 403);
  const token = bearerToken(request);
  if (!token) return failure('unauthorized', 401);

  const {
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SECRET_KEY: secretKey
  } = process.env;
  if (!url || !publishableKey || !secretKey) {
    console.error('Deleting accounts is off: set the Supabase variables');
    return failure('not_configured', 503);
  }

  try {
    const caller = await findCaller(url, publishableKey, token);
    if (!caller) return failure('unauthorized', 401);
    const { id } = caller;
    const [isRestrictedNow, isReported] = await Promise.all([
      isCallerRestricted(url, secretKey, id),
      hasOpenReport(url, secretKey, id)
    ]);
    if (isRestrictedNow) return failure('restricted', 403);
    if (isReported) return failure('reported', 409);
    await deleteUser(url, secretKey, id);
    // After the answer: a connection lost while waiting would hide that the account is gone.
    const email = composeDeleted(new URL(request.url).origin, languageOf(request));
    waitUntil(emailCaller(caller, 'deleted', email));
    return done();
  } catch (error) {
    console.error('Deleting an account failed', error);
    return failure('delete_failed', 502);
  }
}
