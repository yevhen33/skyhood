import vercelConfig from '../../vercel.json';
import { ARCHIVE_URL } from '../api/archive';
import { BASE_MAP_ORIGIN } from '../components/RainMap/mapStyle';
import { GEOCODING_SEARCH_URL, REVERSE_GEOCODE_URL } from '../api/openMeteo';
import { AIR_QUALITY_URL, FORECAST_URL, GEOCODING_GET_URL } from '../lib/weatherUrls';

function globalHeader(key: string): string | undefined {
  return vercelConfig.headers
    .find(rule => rule.source === '/(.*)')
    ?.headers.find(header => header.key === key)?.value;
}

function cspDirective(name: string): string[] {
  const csp = globalHeader('Content-Security-Policy') ?? '';
  const directive = csp
    .split(';')
    .map(part => part.trim().split(/\s+/))
    .find(([directiveName]) => directiveName === name);
  return directive?.slice(1) ?? [];
}

describe('production security headers (vercel.json)', () => {
  it('allows every API origin the app calls in connect-src', () => {
    const connectSrc = cspDirective('connect-src');
    for (const url of [
      FORECAST_URL,
      ARCHIVE_URL,
      GEOCODING_SEARCH_URL,
      GEOCODING_GET_URL,
      AIR_QUALITY_URL,
      REVERSE_GEOCODE_URL,
      BASE_MAP_ORIGIN
    ]) {
      expect(connectSrc).toContain(new URL(url).origin);
    }
  });

  it('allows Sentry ingest hosts (used only when VITE_SENTRY_DSN is set)', () => {
    const connectSrc = cspDirective('connect-src');
    for (const host of ['*.ingest.sentry.io', '*.ingest.us.sentry.io', '*.ingest.de.sentry.io']) {
      expect(connectSrc).toContain(`https://${host}`);
    }
  });

  it('allows each Supabase project over https and wss (online status), and no other', () => {
    const supabase = cspDirective('connect-src').filter(source => source.includes('supabase'));
    const hosts = [
      // skyhood, for production.
      'qmqnhhxcvhemvghydgda.supabase.co',
      // skyhood-test, for the test site.
      'ezixlxmyyfpfaotkmxwu.supabase.co'
    ];
    expect(supabase).toEqual(hosts.flatMap(host => [`https://${host}`, `wss://${host}`]));
  });

  it('allows blob: images, for photos received over the chat (#321)', () => {
    expect(cspDirective('img-src')).toContain('blob:');
  });

  it('keeps camera and microphone switched off (the chat needs neither; #322)', () => {
    const policy = globalHeader('Permissions-Policy') ?? '';
    expect(policy).toContain('camera=()');
    expect(policy).toContain('microphone=()');
  });

  it('keeps scripts same-origin with no inline or eval escape hatches', () => {
    expect(cspDirective('script-src')).toEqual(["'self'"]);
    expect(cspDirective('object-src')).toEqual(["'none'"]);
    expect(cspDirective('frame-ancestors')).toEqual(["'none'"]);
  });

  it('loads styles and fonts only from our own origin (no third-party font CDN)', () => {
    expect(cspDirective('style-src')).toEqual(["'self'"]);
    expect(cspDirective('font-src')).toEqual(["'self'"]);
  });

  it('sets the baseline hardening headers', () => {
    expect(globalHeader('X-Content-Type-Options')).toBe('nosniff');
    // Without the path, also for our own origin: visit counts must not carry the city (lib/visits.ts).
    expect(globalHeader('Referrer-Policy')).toBe('strict-origin');
    expect(globalHeader('Permissions-Policy')).toContain('geolocation=(self)');
    expect(globalHeader('Strict-Transport-Security')).toMatch(/max-age=\d+/);
  });

  it('falls back to the app shell for client-side routes but not for hashed assets or functions', () => {
    const rewrite = vercelConfig.rewrites.at(-1);
    expect(rewrite?.destination).toBe('/app.html');
    const source = new RegExp(`^${rewrite?.source ?? ''}$`);
    expect(source.test('/search/703448')).toBe(true);
    expect(source.test('/assets/index-abc123.js')).toBe(false);
    expect(source.test('/api/city-preview')).toBe(false);
  });

  it('lets functions under /api set their own Cache-Control (CDN caching of link previews)', () => {
    const cacheRules = vercelConfig.headers.filter(rule =>
      rule.headers.some(header => header.key === 'Cache-Control')
    );
    expect(cacheRules.length).toBeGreaterThan(0);
    for (const rule of cacheRules) {
      const source = new RegExp(`^${rule.source}$`);
      expect(source.test('/api/city-preview'), rule.source).toBe(false);
    }
    // Pages still revalidate on every load.
    expect(cacheRules.some(rule => new RegExp(`^${rule.source}$`).test('/about'))).toBe(true);
  });
});

it('keeps the test site, and only it, out of search engines', () => {
  const rules = vercelConfig.headers.filter(rule =>
    rule.headers.some(header => header.key === 'X-Robots-Tag')
  );
  expect(rules).toEqual([
    {
      source: '/(.*)',
      has: [{ type: 'host', value: 'dev.skyhood.app' }],
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]
    }
  ]);
});
