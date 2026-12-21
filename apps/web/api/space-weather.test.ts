import {
  spaceWeatherResponseSchema,
  type SpaceWeatherResponse
} from '../src/lib/spaceWeatherSchema';
import { GET, toKp } from './space-weather';

const NOW = Date.parse('2026-12-21T20:00:00Z');

const record = (time_tag: string, kp: number, observed = 'observed') => ({
  time_tag,
  kp,
  observed,
  noaa_scale: null
});

const SAMPLE = [
  record('2026-12-20T15:00:00', 1.67),
  record('2026-12-20T21:00:00', 2.33),
  record('2026-12-21T18:00:00', 3, 'estimated'),
  record('2026-12-22T00:00:00', 4.67, 'predicted')
];

describe('toKp', () => {
  it('keeps the last day and the forecast, in UTC', () => {
    expect(toKp(SAMPLE, NOW)).toEqual([
      { time: '2026-12-20T21:00:00Z', kp: 2.33, kind: 'observed' },
      { time: '2026-12-21T18:00:00Z', kp: 3, kind: 'estimated' },
      { time: '2026-12-22T00:00:00Z', kp: 4.67, kind: 'predicted' }
    ]);
  });

  it('sorts the periods and skips odd records', () => {
    const periods = toKp([SAMPLE[3], { time_tag: 'soon', kp: 2 }, record('x', 12), SAMPLE[2]], NOW);
    expect(periods.map(period => period.time)).toEqual([
      '2026-12-21T18:00:00Z',
      '2026-12-22T00:00:00Z'
    ]);
  });

  it('fails when no record fits: the format has changed', () => {
    expect(() => toKp([{ time: 1 }], NOW)).toThrow('Unknown Kp format');
    expect(() => toKp({ error: 'down' }, NOW)).toThrow();
  });
});

describe('GET /api/space-weather', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const get = (search = '') =>
    GET(new Request(`https://weather.example/api/space-weather${search}`));

  it('answers with the periods and lets the CDN keep them', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    const fetchMock = vi.fn(async (_input: string | URL) => Response.json(SAMPLE));
    vi.stubGlobal('fetch', fetchMock);

    const response = await get();
    const body = (await response.json()) as SpaceWeatherResponse;

    expect(response.status).toBe(200);
    expect(spaceWeatherResponseSchema.safeParse(body).success).toBe(true);
    expect(body.kp).toHaveLength(3);
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toBe(
      'max-age=900, stale-while-revalidate=3600'
    );
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json'
    );
  });

  it('caches a failure only briefly', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('busy', { status: 503 }))
    );

    const response = await get();

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: 'unavailable' });
    expect(response.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=30,');
  });

  it('refuses parameters without asking NOAA', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect((await get('?nocache=1')).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
