// Vercel Function: sends the emails that wait in the database (#337): notices about decisions of staff
// and news to those who agreed. The database calls it when there are any (private.request_emails).
// Its log has only counts and statuses, nothing about people.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import * as z from 'zod/mini';
import { LANGUAGES } from '../src/i18n/languages.js';
import { composeNews, composeNotice } from '../src/lib/accountEmail.js';
import { hasJobSecret } from './_jobSecret.js';
import { sendEmail, type EmailContent } from '../src/lib/sendEmail.js';

const DATABASE_TIMEOUT_MS = 10_000;
const SEND_TIMEOUT_MS = 8000;
/** The database waits a minute for the answer, and frees an unfinished email after 15 minutes. */
const BATCH = 25;
/** Resend takes a few requests a second. */
const PAUSE_MS = 600;

const NO_STORE = { 'Cache-Control': 'no-store' };

const common = { id: z.uuid(), email: z.string(), language: z.enum(LANGUAGES) };
const queuedSchema = z.discriminatedUnion('kind', [
  z.object({ ...common, kind: z.literal('suspended'), suspended_until: z.string() }),
  z.object({ ...common, kind: z.literal('banned') }),
  z.object({ ...common, kind: z.literal('removed') }),
  z.object({
    ...common,
    kind: z.literal('news'),
    subject: z.string(),
    body: z.string(),
    token: z.nullable(z.uuid())
  })
]);
type QueuedEmail = z.infer<typeof queuedSchema>;

/** One unusable row leaves out only that email. */
function parseQueue(data: unknown): QueuedEmail[] {
  const results = z
    .array(z.unknown())
    .parse(data)
    .map(item => queuedSchema.safeParse(item));
  const unusable = results.filter(result => !result.success).length;
  if (unusable > 0) console.error(`Emails: ${unusable} with unusable data`);
  return results.flatMap(result => (result.success ? result.data : []));
}

function compose(email: QueuedEmail, origin: string): EmailContent {
  if (email.kind === 'news') return composeNews(origin, email.language, email, email.token);
  const until = email.kind === 'suspended' ? email.suspended_until : null;
  return composeNotice(origin, email.language, email.kind, until);
}

async function callDatabase(
  url: string,
  secretKey: string,
  name: 'claim_emails' | 'finish_emails',
  parameters: object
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

const answer = (body: object, status: number) => Response.json(body, { status, headers: NO_STORE });

export async function POST(request: Request): Promise<Response> {
  const {
    VITE_SUPABASE_URL: url,
    SUPABASE_SECRET_KEY: secretKey,
    PUSH_CHECK_SECRET: jobSecret,
    RESEND_API_KEY: apiKey,
    CONTACT_EMAIL_FROM: from
  } = process.env;
  if (!url || !secretKey || !jobSecret || !apiKey || !from) {
    console.error(
      'Emails are off: set the Supabase, Resend, CONTACT_EMAIL_FROM and PUSH_CHECK_SECRET variables'
    );
    return answer({ error: 'not_configured' }, 503);
  }
  if (!hasJobSecret(request, jobSecret)) return answer({ error: 'unauthorized' }, 401);

  try {
    const queue = parseQueue(await callDatabase(url, secretKey, 'claim_emails', { batch: BATCH }));
    const { origin } = new URL(request.url);
    const sent: string[] = [];
    for (const [index, email] of queue.entries()) {
      if (index > 0) await new Promise(resolve => setTimeout(resolve, PAUSE_MS));
      const isSent = await sendEmail(compose(email, origin), {
        apiKey,
        from,
        to: email.email,
        timeoutMs: SEND_TIMEOUT_MS,
        // A second try after a lost answer doesn't bring it twice.
        idempotencyKey: `queue/${email.id}`
      });
      if (isSent) sent.push(email.id);
    }
    if (sent.length > 0) {
      const finish = () => callDatabase(url, secretKey, 'finish_emails', { sent_ids: sent });
      await finish().catch(finish);
    }
    return answer({ sent: sent.length, failed: queue.length - sent.length }, 200);
  } catch (error) {
    console.error('Sending the waiting emails failed', error);
    return answer({ error: 'send_failed' }, 502);
  }
}
