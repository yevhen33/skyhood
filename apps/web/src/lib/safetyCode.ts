/**
 * A safety code both people can read out and compare (#319, part of #76). It is built from the two
 * ends' DTLS certificate fingerprints, which are part of the WebRTC handshake. If the codes match,
 * the two browsers really share one end-to-end connection; if someone sat in the middle with their
 * own certificate, the fingerprints — and so the codes — would differ. The code is the same on both
 * sides because the two fingerprints are sorted before hashing.
 */

/** The certificate fingerprint from an SDP, as upper-case hex without separators, or null. */
export function extractFingerprint(sdp: string): string | null {
  const hex = /^a=fingerprint:\S+ ([0-9A-Fa-f:]+)/m.exec(sdp)?.[1];
  return hex ? hex.replace(/:/g, '').toUpperCase() : null;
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
  let digits = '';
  for (let i = 0; i < 15; i++) digits += ((digest[i] ?? 0) % 10).toString();
  // Three groups of five, e.g. "12345 67890 13579".
  return `${digits.slice(0, 5)} ${digits.slice(5, 10)} ${digits.slice(10, 15)}`;
}
