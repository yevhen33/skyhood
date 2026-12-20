// Vercel Function: deletes the caller's own account. The database removes everything that belongs
// to it (on delete cascade). Nothing about the person is logged.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import * as z from 'zod/mini';
import { isSameOrigin } from '../src/lib/sameOrigin.js';

const TIMEOUT_MS = 6000;

type AccountErrorCode = 'forbidden' | 'unauthorized' | 'not_configured' | 'delete_failed';

const userSchema = z.object({ id: z.uuid() });

const NO_STORE = { 'Cache-Control': 'no-store' };

function failure(error: AccountErrorCode, status: number): Response {
  return Response.json({ error }, { status, headers: NO_STORE });
}

/** Asks Supabase who the token belongs to. The id never comes from the request itself. */
async function findCaller(url: string, key: string, token: string): Promise<string | null> {
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`Checking the token failed with status ${response.status}`);
  return userSchema.parse(await response.json()).id;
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

export async function DELETE(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) return failure('forbidden', 403);
  const token = /^Bearer (\S+)$/.exec(request.headers.get('Authorization') ?? '')?.[1];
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
    const id = await findCaller(url, publishableKey, token);
    if (!id) return failure('unauthorized', 401);
    await deleteUser(url, secretKey, id);
    return new Response(null, { status: 204, headers: NO_STORE });
  } catch (error) {
    console.error('Deleting an account failed', error);
    return failure('delete_failed', 502);
  }
}
