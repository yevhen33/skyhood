import { createHmac } from 'node:crypto';
import { buildIceServers } from './turn-credentials';

describe('buildIceServers', () => {
  it('gives STUN only when no TURN server is configured', () => {
    const servers = buildIceServers({}, 1_000);
    expect(servers).toEqual([{ urls: 'stun:stun.l.google.com:19302' }]);
  });

  it('adds short-lived TURN credentials when configured', () => {
    const servers = buildIceServers(
      { TURN_URLS: 'turn:relay.example:3478, turns:relay.example:5349', TURN_SECRET: 'shh' },
      1_000
    );
    expect(servers[0]).toEqual({ urls: 'stun:stun.l.google.com:19302' });
    const turn = servers[1];
    expect(turn?.urls).toEqual(['turn:relay.example:3478', 'turns:relay.example:5349']);
    // Username is the expiry; credential is the coturn HMAC of it.
    expect(turn?.username).toBe(String(1_000 + 3600));
    const expected = createHmac('sha1', 'shh')
      .update(String(1_000 + 3600))
      .digest('base64');
    expect(turn?.credential).toBe(expected);
  });

  it('ignores a blank TURN secret', () => {
    const servers = buildIceServers(
      { TURN_URLS: 'turn:relay.example:3478', TURN_SECRET: '' },
      1_000
    );
    expect(servers).toHaveLength(1);
  });
});
