// Vercel Function: hands the browser the ICE servers for a chat connection (#320, part of #76).
// Always a public STUN server; and, when a TURN server is configured, short-lived TURN credentials
// so no static secret ever reaches the client. The relay is only needed on networks where a direct
// connection fails, and lets a user hide their IP from the other person ("always relay").
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import { createHmac } from 'node:crypto';
import { bearerToken, findCaller, isCallerRestricted } from './_caller.js';

/** A free public STUN server; enough for most direct connections. */
const STUN_URL = 'stun:stun.l.google.com:19302';
/** How long the TURN credentials stay valid. */
const TTL_SECONDS = 3600;

interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

interface TurnConfig {
  TURN_URLS?: string;
  TURN_SECRET?: string;
}

/**
 * The ICE servers for the given config and moment. STUN always; TURN too when both TURN_URLS (one or
 * more comma-separated turn:/turns: URLs) and TURN_SECRET (shared with the TURN server) are set. The
 * credentials follow coturn's time-limited scheme: the username is an expiry timestamp with the person's
 * id and the credential is base64(HMAC-SHA1(secret, username)), so they cannot be reused once they
 * expire, and the TURN server can limit each person.
 */
export function buildIceServers(env: TurnConfig, nowSeconds: number, userId: string): IceServer[] {
  const servers: IceServer[] = [{ urls: STUN_URL }];
  const urls = env.TURN_URLS?.split(',')
    .map(url => url.trim())
    .filter(Boolean);
  const secret = env.TURN_SECRET;
  if (urls && urls.length > 0 && secret) {
    const username = `${nowSeconds + TTL_SECONDS}:${userId}`;
    // HMAC-SHA1 is fixed by the TURN REST scheme (draft-uberti-behave-turn-rest) that coturn
    // implements, so it must stay SHA1 to interoperate. It is a keyed MAC over a public
    // username, not a hash of anything secret, so SHA1 here is not a weakness.
    const credential = createHmac('sha1', secret).update(username).digest('base64');
    servers.push({ urls, username, credential });
  }
  return servers;
}

const NO_STORE = { 'Cache-Control': 'no-store' };
const refuse = (error: string, status: number) =>
  Response.json({ error }, { status, headers: NO_STORE });

export async function GET(request: Request): Promise<Response> {
  const {
    TURN_URLS,
    TURN_SECRET,
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SECRET_KEY: secretKey
  } = process.env;
  // Nothing to protect: the public server is in the app's code too.
  if (!TURN_URLS || !TURN_SECRET) {
    return Response.json({ iceServers: [{ urls: STUN_URL }] }, { headers: NO_STORE });
  }
  // The relay costs its owner traffic and shows their address, so only people with an account get it.
  if (!url || !publishableKey || !secretKey) return refuse('not_configured', 503);
  const token = bearerToken(request);
  if (!token) return refuse('unauthorized', 401);
  try {
    const caller = await findCaller(url, publishableKey, token);
    if (!caller) return refuse('unauthorized', 401);
    if (await isCallerRestricted(url, secretKey, caller.id)) return refuse('restricted', 403);
    const now = Math.floor(Date.now() / 1000);
    const iceServers = buildIceServers({ TURN_URLS, TURN_SECRET }, now, caller.id);
    return Response.json({ iceServers }, { headers: NO_STORE });
  } catch (error) {
    console.error('Preparing TURN credentials failed', error);
    return refuse('failed', 502);
  }
}
