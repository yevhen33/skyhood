import { countMessage, forgetMessages, rememberedAttempts, visitorOf } from './contactLimit';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const NOW = Date.parse('2026-12-24T12:00:00Z');

beforeEach(forgetMessages);

/** Seconds to wait, or null when the message is accepted. */
function send(visitor: string | undefined, now = NOW): number | null {
  const result = countMessage(visitor, now);
  return result.accepted ? null : result.waitSeconds;
}
const sendMany = (times: number, visitor: (index: number) => string | undefined, now = NOW) =>
  Array.from({ length: times }, (_, index) => send(visitor(index), now));
const accepted = (times: number) => Array(times).fill(null);

describe('countMessage', () => {
  it('gives one visitor 5 messages in 10 minutes, and others are not affected', () => {
    expect(sendMany(5, () => 'a')).toEqual(accepted(5));
    expect(send('a', NOW + MINUTE)).toBe(9 * 60);
    expect(send('b', NOW + MINUTE)).toBeNull();
    expect(send('a', NOW + 10 * MINUTE)).toBeNull();
  });

  it('gives one visitor 8 messages a day, so nobody closes the forms for everyone alone', () => {
    let sent = 0;
    for (let time = 0; time < 12 * HOUR; time += 2 * MINUTE) {
      if (send('a', NOW + time) === null) sent++;
    }
    expect(sent).toBe(8);
    expect(send('b', NOW + 12 * HOUR)).toBeNull();
    expect(send('a', NOW + 24 * HOUR)).toBeNull();
  });

  it('takes 20 messages an hour from everyone together', () => {
    expect(sendMany(20, index => `visitor ${index}`)).toEqual(accepted(20));
    expect(send('another')).toBe(3600);
    expect(send('another', NOW + HOUR)).toBeNull();
  });

  it('takes 80 messages a day', () => {
    for (let hour = 0; hour < 4; hour++) {
      expect(sendMany(20, index => `${hour} ${index}`, NOW + hour * HOUR)).toEqual(accepted(20));
    }
    expect(send('another', NOW + 5 * HOUR)).toBe(19 * 3600);
    expect(send('another', NOW + 24 * HOUR)).toBeNull();
  });

  it('limits only the total when the visitor is unknown', () => {
    expect(sendMany(20, () => undefined)).toEqual(accepted(20));
    expect(send(undefined)).toBe(3600);
  });

  it('gives the place back when sending failed, but not without end', () => {
    for (let attempt = 0; attempt < 15; attempt++) {
      const result = countMessage('a', NOW);
      expect(result.accepted).toBe(true);
      if (result.accepted) result.release();
    }
    expect(send('a')).toBe(600);
    expect(send('b')).toBeNull();
    expect(send('a', NOW + 10 * MINUTE)).toBeNull();
  });

  it('forgets the address after a day, even if nobody writes again', () => {
    vi.useFakeTimers();
    countMessage('a');
    expect(rememberedAttempts()).toBe(1);
    vi.advanceTimersByTime(24 * HOUR);
    expect(rememberedAttempts()).toBe(0);
    vi.useRealTimers();
  });
});

describe('visitorOf', () => {
  const from = (value: string, proxies?: number) =>
    visitorOf(new Headers({ 'X-Forwarded-For': value }), proxies);

  it('trusts only the address our own proxy added', () => {
    expect(from('203.0.113.7')).toBe('203.0.113.7');
    expect(from('1.1.1.1, 203.0.113.7')).toBe('203.0.113.7');
    expect(visitorOf(new Headers())).toBeUndefined();
  });

  it('looks past more proxies, and trusts nothing without one', () => {
    expect(from('1.1.1.1, 203.0.113.7, 10.0.0.1', 2)).toBe('203.0.113.7');
    expect(from('203.0.113.7', 2)).toBeUndefined();
    expect(from('203.0.113.7', 0)).toBeUndefined();
  });

  it('takes the addresses of one IPv6 network for one visitor', () => {
    expect(from('2001:db8:0:12::1')).toBe('2001:db8:0:12');
    expect(from('2001:0DB8:0000:0012:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:0:12');
    expect(from('2001:db8::1')).toBe('2001:db8:0:0');
    expect(from('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });

  it('leaves out the port', () => {
    expect(from('203.0.113.7:51234')).toBe('203.0.113.7');
    expect(from('[2001:db8:0:12::1]:443')).toBe('2001:db8:0:12');
  });
});
