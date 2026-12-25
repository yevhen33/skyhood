// Vercel Function: hands the browser the ICE servers for a chat connection (#320, part of #76).
// Always a public STUN server; and, when a TURN server is configured, short-lived TURN credentials
// so no static secret ever reaches the client. The relay is only needed on networks where a direct
// connection fails, and lets a user hide their IP from the other person ("always relay").
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import { createHmac } from 'node:crypto';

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
 * credentials follow coturn's time-limited scheme: the username is an expiry timestamp and the
 * credential is base64(HMAC-SHA1(secret, username)), so they cannot be reused once they expire.
 */
export function buildIceServers(env: TurnConfig, nowSeconds: number): IceServer[] {
  const servers: IceServer[] = [{ urls: STUN_URL }];
  const urls = env.TURN_URLS?.split(',')
    .map(url => url.trim())
    .filter(Boolean);
  const secret = env.TURN_SECRET;
  if (urls && urls.length > 0 && secret) {
    const username = String(nowSeconds + TTL_SECONDS);
    // HMAC-SHA1 is fixed by the TURN REST scheme (draft-uberti-behave-turn-rest) that coturn
    // implements, so it must stay SHA1 to interoperate. It is a keyed MAC over a public expiry
    // timestamp, not a hash of anything secret, so SHA1 here is not a weakness.
    const credential = createHmac('sha1', secret).update(username).digest('base64');
    servers.push({ urls, username, credential });
  }
  return servers;
}

export async function GET(request: Request): Promise<Response> {
  // Browsers send this on a same-origin fetch; it keeps another site from minting credentials.
  const site = request.headers.get('Sec-Fetch-Site');
  if (site && site !== 'same-origin' && site !== 'same-site') {
    return Response.json(
      { error: 'forbidden' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  const iceServers = buildIceServers(process.env, Math.floor(Date.now() / 1000));
  // Short max-age: the credentials expire, so a cached copy must not outlive them.
  return Response.json({ iceServers }, { headers: { 'Cache-Control': 'private, max-age=300' } });
}
