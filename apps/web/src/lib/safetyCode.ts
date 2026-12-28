/**
 * A safety code both people can read out and compare (#319, part of #76). It is built from the two
 * ends' DTLS certificate fingerprints, which are part of the WebRTC handshake. If the codes match,
 * the two browsers really share one end-to-end connection; if someone sat in the middle with their
 * own certificate, the fingerprints — and so the codes — would differ. The code is the same on both
 * sides because the two fingerprints are sorted before hashing.
 *
 * It has to be long: whoever sits in the middle picks both of their own certificates, and could try
 * pairs until two short codes are equal.
 */

const GROUPS = 6;
const GROUP_DIGITS = 5;

/**
 * The certificate fingerprint from an SDP, as upper-case hex without separators. Null if there is none,
 * or several: the browser accepts any of them, so the code could be made of one that isn't in use.
 */
export function extractFingerprint(sdp: string): string | null {
  const lines = sdp.match(/^a=fingerprint:.*$/gim) ?? [];
  const [found, ...others] = new Set(lines.map(line => line.trim().toUpperCase()));
  const hex = /^A=FINGERPRINT:SHA-256 ([0-9A-F:]+)$/.exec(found ?? '')?.[1];
  return hex && others.length === 0 ? hex.replace(/:/g, '') : null;
}

/** Groups of digits both sides can compare out loud, or null if a fingerprint is missing. */
export async function computeSafetyCode(
  localSdp: string,
  remoteSdp: string
): Promise<string | null> {
  const local = extractFingerprint(localSdp);
  const remote = extractFingerprint(remoteSdp);
  if (!local || !remote) return null;
  const joined = [local, remote].sort().join('');
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(joined))
  );
  const digits = Array.from(digest.subarray(0, GROUPS * GROUP_DIGITS), byte => byte % 10).join('');
  return Array.from({ length: GROUPS }, (_, group) =>
    digits.slice(group * GROUP_DIGITS, (group + 1) * GROUP_DIGITS)
  ).join(' ');
}
