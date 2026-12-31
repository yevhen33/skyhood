import * as z from 'zod/mini';
import { getSupabase } from './supabase';

/**
 * The ICE servers for a chat connection (#320, part of #76), fetched from /api/turn-credentials and
 * cached in memory. A public STUN server always works on its own; TURN, when the server adds it,
 * helps on networks where a direct connection fails. The cache is warmed once so the connection can
 * read it without waiting; it falls back to STUN alone if the fetch fails.
 */

const STUN_FALLBACK: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }];
/** Credentials are short-lived; drop the cache well before they could expire. */
const CACHE_MS = 10 * 60 * 1000;

const schema = z.object({
  iceServers: z.array(
    z.object({
      urls: z.union([z.string(), z.array(z.string())]),
      username: z.optional(z.string()),
      credential: z.optional(z.string())
    })
  )
});

let cache: { at: number; servers: RTCIceServer[] } | undefined;
/** Outlives the cache: the credentials expire, the server stays. */
let isRelayKnown = false;
let inFlight: Promise<void> | undefined;

/** Fetches the ICE servers once and caches them. Safe to call again; errors are swallowed. */
export function loadIceServers(): Promise<void> {
  if (cache && Date.now() - cache.at < CACHE_MS) return Promise.resolve();
  inFlight ??= getSupabase()
    .then(supabase => supabase.auth.getSession())
    .then(({ data }) =>
      fetch('/api/turn-credentials', {
        headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` }
      })
    )
    .then(async response => {
      if (!response.ok) throw new Error('turn credentials unavailable');
      const data = schema.parse(await response.json());
      cache = { at: Date.now(), servers: data.iceServers as RTCIceServer[] };
      isRelayKnown = canRelay();
    })
    .catch(() => {
      // Keep STUN-only; a relay just isn't available this time.
    })
    .finally(() => {
      inFlight = undefined;
    });
  return inFlight;
}

/** The cached ICE servers, or STUN alone if none have loaded yet. */
export function currentIceServers(): RTCIceServer[] {
  return cache && Date.now() - cache.at < CACHE_MS ? cache.servers : STUN_FALLBACK;
}

/** Whether a connection made now could go through a relay. */
export const canRelay = (): boolean =>
  currentIceServers().some(({ urls }) => [urls].flat().some(url => /^turns?:/.test(url)));

/** Whether the site has a relay at all, also while its credentials are being renewed. */
export const hasRelay = (): boolean => isRelayKnown;
