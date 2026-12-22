import { detectBrowserKind } from './browserKind';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';

describe('detectBrowserKind', () => {
  it.each([
    [`${IPHONE} Version/18.5 Mobile/15E148 Safari/604.1`, 5, 'iosSafari'],
    [`${IPHONE} CriOS/140.0 Mobile/15E148 Safari/604.1`, 5, 'ios'],
    [`${MAC} AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15`, 5, 'iosSafari'],
    [`${MAC} AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15`, 0, 'macSafari'],
    [`${MAC} AppleWebKit/537.36 Chrome/140.0 Safari/537.36`, 0, 'desktop'],
    [`${MAC} Gecko/20100101 Firefox/140.0`, 0, 'firefox'],
    ['Mozilla/5.0 (Linux; Android 10; K) Chrome/140.0 Mobile Safari/537.36', 5, 'android'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36', 10, 'desktop']
  ] as const)('%s with %i touch points: %s', (userAgent, maxTouchPoints, kind) => {
    expect(detectBrowserKind({ userAgent, maxTouchPoints })).toBe(kind);
  });
});
