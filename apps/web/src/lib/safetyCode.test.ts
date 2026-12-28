import { computeSafetyCode, extractFingerprint } from './safetyCode';

const sdp = (fingerprint: string) =>
  `v=0\r\na=group:BUNDLE 0\r\na=fingerprint:sha-256 ${fingerprint}\r\na=setup:actpass\r\n`;

const FP_A = 'AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99';
const FP_B = '11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00';

describe('safetyCode', () => {
  it('pulls the fingerprint out of an SDP as plain upper-case hex', () => {
    expect(extractFingerprint(sdp(FP_A))).toBe('AABBCCDDEEFF00112233445566778899');
    expect(extractFingerprint(sdp('ab:cd'))).toBe('ABCD');
  });

  it('returns null when there is no fingerprint', () => {
    expect(extractFingerprint('v=0\r\na=setup:actpass\r\n')).toBeNull();
  });

  it('trusts only one SHA-256 fingerprint', () => {
    expect(extractFingerprint(sdp(FP_A) + sdp(FP_A))).toBe('AABBCCDDEEFF00112233445566778899');
    expect(extractFingerprint(sdp(FP_A) + sdp(FP_B))).toBeNull();
    expect(extractFingerprint(sdp(FP_A).replace('sha-256', 'sha-1'))).toBeNull();
  });

  it('builds a grouped digit code', async () => {
    const code = await computeSafetyCode(sdp(FP_A), sdp(FP_B));
    expect(code).toMatch(/^\d{5}( \d{5}){5}$/);
  });

  it('gives both sides the same code regardless of order', async () => {
    const one = await computeSafetyCode(sdp(FP_A), sdp(FP_B));
    const other = await computeSafetyCode(sdp(FP_B), sdp(FP_A));
    expect(one).toBe(other);
  });

  it('gives a different code for a different connection', async () => {
    const original = await computeSafetyCode(sdp(FP_A), sdp(FP_B));
    const impostor = await computeSafetyCode(sdp(FP_A), sdp('FF:FF:FF:FF:FF:FF:FF:FF'));
    expect(original).not.toBe(impostor);
  });

  it('returns null if either side has no fingerprint', async () => {
    expect(await computeSafetyCode(sdp(FP_A), 'v=0')).toBeNull();
  });
});
