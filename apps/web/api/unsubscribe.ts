// Vercel Function: withdraws the consent to news by the token of an email (#337), without signing in.
// Mail apps call it too, with their own "Unsubscribe" button (RFC 8058), so the origin isn't checked:
// the token is the permission. Only POST: link scanners open every link of an email.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import * as z from 'zod/mini';

const TIMEOUT_MS = 8000;
const NO_STORE = { 'Cache-Control': 'no-store' };

const failure = (error: string, status: number) =>
  Response.json({ error }, { status, headers: NO_STORE });

export async function POST(request: Request): Promise<Response> {
  const token = z.uuid().safeParse(new URL(request.url).searchParams.get('token'));
  if (!token.success) return failure('invalid', 400);

  const { VITE_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secretKey } = process.env;
  if (!url || !secretKey) {
    console.error('Unsubscribing is off: set the Supabase variables');
    return failure('not_configured', 503);
  }
  try {
    const response = await fetch(`${url}/rest/v1/rpc/unsubscribe_newsletter`, {
      method: 'POST',
      headers: { apikey: secretKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: token.data }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!response.ok) throw new Error(`The database answered with status ${response.status}`);
    // The same for an unknown key: its account is deleted, or its news were off already.
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch (error) {
    console.error('Unsubscribing failed', error);
    return failure('failed', 502);
  }
}
