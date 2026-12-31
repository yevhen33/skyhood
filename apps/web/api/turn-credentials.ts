// Vercel Function: hands the browser the ICE servers for a chat connection (#320, part of #76).
// Always a public STUN server; and, when the credential of a Metered relay is configured, that too.
// The browser prefers a direct connection: the relay is asked for an address in every chat, but carries
// the encrypted messages only where a direct one fails (two phones on mobile networks), or for a user
// who hides their IP from the other person.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import { bearerToken, findCaller, isCallerRestricted } from './_caller.js';

/** A free public STUN server; enough for most direct connections. */
const STUN_URL = 'stun:stun.l.google.com:19302';
/** One for each kind of network. Every further one makes the browser search longer. */
const RELAY_URLS = [
  'turn:standard.relay.metered.ca:80',
  'turn:standard.relay.metered.ca:80?transport=tcp',
  // Looks like an ordinary website to a strict firewall.
  'turns:standard.relay.metered.ca:443?transport=tcp'
];

const NO_STORE = { 'Cache-Control': 'no-store' };
const refuse = (error: string, status: number) =>
  Response.json({ error }, { status, headers: NO_STORE });

export async function GET(request: Request): Promise<Response> {
  const {
    TURN_USERNAME: username,
    TURN_PASSWORD: credential,
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SECRET_KEY: secretKey
  } = process.env;
  // Nothing to protect: the public server is in the app's code too.
  if (!username || !credential) {
    return Response.json({ iceServers: [{ urls: STUN_URL }] }, { headers: NO_STORE });
  }
  // The traffic of the relay is limited, so only people with an account get it. They share one
  // credential: Metered needs up to two minutes to make a new one work, too long for one per chat.
  if (!url || !publishableKey || !secretKey) return refuse('not_configured', 503);
  const token = bearerToken(request);
  if (!token) return refuse('unauthorized', 401);
  try {
    const caller = await findCaller(url, publishableKey, token);
    if (!caller) return refuse('unauthorized', 401);
    if (await isCallerRestricted(url, secretKey, caller.id)) return refuse('restricted', 403);
    const iceServers = [{ urls: STUN_URL }, { urls: RELAY_URLS, username, credential }];
    return Response.json({ iceServers }, { headers: NO_STORE });
  } catch (error) {
    console.error('Preparing TURN credentials failed', error);
    return refuse('failed', 502);
  }
}
