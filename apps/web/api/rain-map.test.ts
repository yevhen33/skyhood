import { GET, toRainMap } from './rain-map';

const NOW = Date.parse('2026-12-24T14:33:00Z');
const URL_ = 'https://skyhood.app/api/rain-map';

/** A run with an hourly file for each of its first `count` hours. */
const latest = (run: string, count: number) => ({
  reference_time: `${run}:00:00Z`,
  valid_times: Array.from(
    { length: count },
    (_, hour) =>
      `${new Date(Date.parse(`${run}:00:00Z`) + hour * 3600e3).toISOString().slice(0, 16)}Z`
  )
});

it('lists the current hour and the next day', () => {
  const map = toRainMap(latest('2026-12-24T06', 109), NOW);
  expect(map.run).toBe('2026-12-24T06');
  expect(map.hours).toHaveLength(25);
  expect(map.hours[0]).toBe('2026-12-24T14');
  expect(map.hours.at(-1)).toBe('2026-12-25T14');
});

it('leaves out hours without a file', () => {
  // The last file, 16:00, is about the hour from 15:00.
  expect(toRainMap(latest('2026-12-24T06', 11), NOW).hours).toEqual([
    '2026-12-24T14',
    '2026-12-24T15'
  ]);
});

it('fails for a run that has ended or an unknown format', () => {
  expect(() => toRainMap(latest('2026-12-20T06', 20), NOW)).toThrow();
  expect(() => toRainMap({ valid_times: [] }, NOW)).toThrow();
});

it('is cached by the CDN, and a failure is not kept by browsers', async () => {
  vi.setSystemTime(NOW);
  const fetchMock = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(latest('2026-12-24T06', 109)))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.spyOn(console, 'error').mockImplementation(() => {});

  const ok = await GET(new Request(URL_));
  expect(ok.status).toBe(200);
  expect(ok.headers.get('Vercel-CDN-Cache-Control')).toContain('max-age=300');
  const failed = await GET(new Request(URL_));
  expect(failed.status).toBe(502);
  expect(failed.headers.get('Cache-Control')).toBe('no-store');

  expect((await GET(new Request(`${URL_}?a=1`))).status).toBe(404);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
