// Vercel Function: emails a feedback or idea form submission to the site owner through Resend.
// Nothing is stored here, and submitted values are never logged.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import { contactRequestSchema, type ContactRequest } from '../src/lib/contactSchema.js';
import { isSameOrigin } from '../src/lib/sameOrigin.js';

const RESEND_URL = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 8000;
// Room for the longest valid form in any script, JSON-escaped.
const MAX_BODY_BYTES = 20_000;
// Works without a verified domain, but only delivers to the Resend account's own address.
const DEFAULT_FROM = 'Skyhood <onboarding@resend.dev>';

type ContactErrorCode =
  'forbidden' | 'unsupported_type' | 'too_large' | 'invalid' | 'not_configured' | 'send_failed';

function json(body: { ok: true } | { error: ContactErrorCode }, status: number): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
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

async function sendEmail(submission: ContactRequest, apiKey: string, to: string): Promise<boolean> {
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
        ...composeEmail(submission)
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS)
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

  const { RESEND_API_KEY: apiKey, CONTACT_EMAIL_TO: to } = process.env;
  if (!apiKey || !to) {
    console.error('Contact email is off: set RESEND_API_KEY and CONTACT_EMAIL_TO');
    return json({ error: 'not_configured' }, 503);
  }

  return (await sendEmail(submission.data, apiKey, to))
    ? json({ ok: true }, 200)
    : json({ error: 'send_failed' }, 502);
}
