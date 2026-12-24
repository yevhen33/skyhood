import sharp from 'sharp';
import { readRain } from '../src/lib/rainFile';
import { TILE_SIZE } from '../src/lib/rainGrid';
import { RAIN_STEPS, rainStep } from '../src/lib/rainScale';
import { GET, parseTile, toPng } from './rain-tile';

vi.mock('../src/lib/rainFile', async original => ({
  ...(await original()),
  readRain: vi.fn()
}));

const NOW = Date.parse('2026-12-24T14:33:00Z');
const tileUrl = (query: string) => `https://skyhood.app/api/rain-tile?${query}`;
const QUERY = 'run=2026-12-24T06&hour=2026-12-24T14&x=4&y=2';

beforeEach(() => {
  vi.setSystemTime(NOW);
  vi.mocked(readRain).mockReset();
});

it('reads the address of a tile', () => {
  expect(parseTile(tileUrl(QUERY), NOW)).toEqual({
    run: '2026-12-24T06',
    hour: '2026-12-24T14',
    x: 4,
    y: 2
  });
});

it.each([
  ['no parameters', ''],
  ['an extra parameter', `${QUERY}&a=1`],
  ['another order', 'hour=2026-12-24T14&run=2026-12-24T06&x=4&y=2'],
  ['another spelling of a number', QUERY.replace('x=4', 'x=04')],
  ['a tile outside of the map', QUERY.replace('x=4', 'x=8')],
  ['a missing tile number', 'run=2026-12-24T06&hour=2026-12-24T14&x=&y=2'],
  ['an unknown run', QUERY.replace('24T06', '24T07')],
  ['a run of the future', QUERY.replace('24T06', '24T18').replace('24T14', '24T20')],
  ['an old run', QUERY.replace('24T06', '20T06')],
  ['an hour before the run', QUERY.replace('24T14', '24T05')],
  ['an hour too far ahead', QUERY.replace('2026-12-24T14', '2026-12-28T14')],
  ['a path instead of a run', QUERY.replace('2026-12-24T06', '../../x')]
])('refuses %s', async (_, query) => {
  expect(parseTile(tileUrl(query), NOW)).toBeNull();
  expect((await GET(new Request(tileUrl(query)))).status).toBe(404);
  expect(readRain).not.toHaveBeenCalled();
});

it('draws a picture that programs can read, with the colors of the scale', async () => {
  const pixels = new Uint8Array(TILE_SIZE * TILE_SIZE);
  pixels[1] = rainStep(2);
  const { data, info } = await sharp(toPng(pixels))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect([info.width, info.height, info.channels]).toEqual([TILE_SIZE, TILE_SIZE, 4]);
  expect(data[3]).toBe(0);
  const step = RAIN_STEPS[rainStep(2) - 1];
  expect([...data.subarray(4, 8)]).toEqual([...(step?.color ?? []), step?.alpha]);
});

it('answers with a tile the CDN keeps', async () => {
  vi.mocked(readRain).mockImplementation((_url, { start, end }) =>
    Promise.resolve(new Float32Array(end - start))
  );
  const response = await GET(new Request(tileUrl(QUERY)));
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Type')).toBe('image/png');
  expect(response.headers.get('Vercel-CDN-Cache-Control')).toBe('max-age=172800');
});

it('keeps no failure in the browser', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(readRain).mockRejectedValue(new Error('Status 404'));
  const response = await GET(new Request(tileUrl(QUERY)));
  expect(response.status).toBe(502);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
});
