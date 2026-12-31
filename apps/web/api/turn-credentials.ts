// Vercel Function: hands the browser the ICE servers for a chat connection (#320, part of #76).
// Always a STUN server; and, when a TURN key of Cloudflare Realtime is configured, a relay with
// short-lived credentials, so the key never reaches the client. The relay carries the encrypted chat
// where a direct connection fails (two phones on mobile networks), and lets a user hide their IP from
// the other person.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import { createHmac } from 'node:crypto';
import * as z from 'zod/mini';
import { bearerToken, findCaller, isCallerRestricted } from './_caller.js';

/** Free and without a key; enough for most direct connections. */
const STUN_URL = 'stun:stun.cloudflare.com:3478';
/** One for each kind of network. Every further one makes the browser search longer. */
const TURN_URLS = [
  'turn:turn.cloudflare.com:3478?transport=udp',
  'turn:turn.cloudflare.com:80?transport=tcp',
  // Looks like an ordinary website to a strict firewall.
  'turns:turn.cloudflare.com:443?transport=tcp'
];
/** A chat over the relay can't outlast them. */
const TTL_SECONDS = 2 * 3600;
const TIMEOUT_MS = 4500;

interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

const relaySchema = z.object({
  iceServers: z.array(
    z.object({ username: z.optional(z.string()), credential: z.optional(z.string()) })
  )
});

/**
 * The same for every chat of an account, so that its traffic can be told apart in Cloudflare's
 * analytics. Only we, with the key, can tell whose it is.
 */
const accountCode = (keyToken: string, userId: string): string =>
  createHmac('sha256', keyToken).update(userId).digest('hex').slice(0, 32);

async function createRelay(keyId: string, keyToken: string, userId: string): Promise<IceServer> {
  const response = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${keyToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ttl: TTL_SECONDS,
        customIdentifier: accountCode(keyToken, userId)
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    }
  );
  if (!response.ok) throw new Error(`Cloudflare answered with status ${response.status}`);
  const { iceServers } = relaySchema.parse(await response.json());
  const relay = iceServers.find(({ username, credential }) => username && credential);
  if (!relay) throw new Error('Cloudflare sent no credentials');
  return { urls: TURN_URLS, username: relay.username, credential: relay.credential };
}

const NO_STORE = { 'Cache-Control': 'no-store' };
const refuse = (error: string, status: number) =>
  Response.json({ error }, { status, headers: NO_STORE });

export async function GET(request: Request): Promise<Response> {
  const {
    TURN_KEY_ID,
    TURN_KEY_API_TOKEN,
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SECRET_KEY: secretKey
  } = process.env;
  // Nothing to protect: the public server is in the app's code too.
  if (!TURN_KEY_ID || !TURN_KEY_API_TOKEN) {
    return Response.json({ iceServers: [{ urls: STUN_URL }] }, { headers: NO_STORE });
  }
  // The relay costs its owner traffic, so only people with an account get it.
  if (!url || !publishableKey || !secretKey) return refuse('not_configured', 503);
  const token = bearerToken(request);
  if (!token) return refuse('unauthorized', 401);
  try {
    const caller = await findCaller(url, publishableKey, token);
    if (!caller) return refuse('unauthorized', 401);
    if (await isCallerRestricted(url, secretKey, caller.id)) return refuse('restricted', 403);
    const relay = await createRelay(TURN_KEY_ID, TURN_KEY_API_TOKEN, caller.id);
    return Response.json({ iceServers: [{ urls: STUN_URL }, relay] }, { headers: NO_STORE });
  } catch (error) {
    console.error('Preparing TURN credentials failed', error);
    return refuse('failed', 502);
  }
}
