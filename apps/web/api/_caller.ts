// Who calls a function, for those that act for a signed-in person. Not a function itself: Vercel skips
// files that start with an underscore.
import * as z from 'zod/mini';
import { isRestricted } from '../src/lib/accountRestriction.js';

/** One of the three steps of deleting an account (api/account.ts). */
const TIMEOUT_MS = 4500;

const userSchema = z.object({
  id: z.uuid(),
  email: z.optional(z.string()),
  created_at: z.optional(z.string())
});
export type Caller = z.infer<typeof userSchema>;

const accessSchema = z.array(
  z.object({ status: z.string(), suspended_until: z.nullable(z.string()) })
);

export function bearerToken(request: Request): string | undefined {
  return /^Bearer (\S+)$/.exec(request.headers.get('Authorization') ?? '')?.[1];
}

/** Asks Supabase who the token belongs to. The id never comes from the request itself. */
export async function findCaller(url: string, key: string, token: string): Promise<Caller | null> {
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (response.status === 401 || response.status === 403) return null;
  if (!response.ok) throw new Error(`Checking the token failed with status ${response.status}`);
  return userSchema.parse(await response.json());
}

/** Whether the account is suspended or banned. Its session works all the same. */
export async function isCallerRestricted(
  url: string,
  secretKey: string,
  id: string
): Promise<boolean> {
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
