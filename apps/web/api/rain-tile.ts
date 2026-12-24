// Vercel Function: one tile of the precipitation map, drawn from the ECMWF IFS model (#290).
// A tile never changes, so the CDN keeps it: each is drawn about once per region of the CDN.
import { crc32, deflateSync } from 'node:zlib';
import { parseHour, rainFileUrl, readRain } from '../src/lib/rainFile.js';
import { drawTile, gridBand, TILE_SIZE, TILES_ACROSS } from '../src/lib/rainGrid.js';
import { HOUR_PATTERN, RUN_PATTERN } from '../src/lib/rainMapSchema.js';
import { RAIN_STEPS } from '../src/lib/rainScale.js';

const SOURCE_TIMEOUT_MS = 9000;
const DAY = 86400;
const HOUR_MS = 60 * 60 * 1000;
/** Older runs are of no use to the map, and only a limited number of tiles can be asked for. */
const MAX_RUN_AGE_MS = 48 * HOUR_MS;
const MAX_HOURS_AHEAD = 60;

interface Tile {
  run: string;
  hour: string;
  x: number;
  y: number;
}

/** Null unless it is a tile the map can need, written in the one way the map writes it. */
export function parseTile(url: string, now: number): Tile | null {
  const { search, searchParams } = new URL(url);
  const run = searchParams.get('run') ?? '';
  const hour = searchParams.get('hour') ?? '';
  const x = Number(searchParams.get('x'));
  const y = Number(searchParams.get('y'));
  // Any other spelling of the same tile would be a new cache entry.
  if (search !== `?run=${run}&hour=${hour}&x=${x}&y=${y}`) return null;
  if (!RUN_PATTERN.test(run) || !HOUR_PATTERN.test(hour)) return null;

  const isIndex = (value: number) => Number.isInteger(value) && value >= 0 && value < TILES_ACROSS;
  const runTime = parseHour(run);
  const ahead = (parseHour(hour) - runTime) / HOUR_MS;
  const isRecent = runTime <= now && now - runTime <= MAX_RUN_AGE_MS;
  const isInRun = ahead >= 0 && ahead <= MAX_HOURS_AHEAD;
  return isIndex(x) && isIndex(y) && isRecent && isInRun ? { run, hour, x, y } : null;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length);
  chunk.write(type, 4, 'latin1');
  chunk.set(data, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + data.length)), 8 + data.length);
  return chunk;
}

/** A PNG with a palette: 4–20 kB for a tile, a fifth of the same picture in full color. */
export function toPng(pixels: Uint8Array): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(TILE_SIZE, 0);
  header.writeUInt32BE(TILE_SIZE, 4);
  // 8 bits per pixel, color type 3: palette.
  header.set([8, 3, 0, 0, 0], 8);
  // Every row starts with a byte for its filter: none.
  const rows = Buffer.alloc((TILE_SIZE + 1) * TILE_SIZE);
  for (let y = 0; y < TILE_SIZE; y++) {
    rows.set(pixels.subarray(y * TILE_SIZE, (y + 1) * TILE_SIZE), y * (TILE_SIZE + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('PLTE', Buffer.from([0, 0, 0, ...RAIN_STEPS.flatMap(step => step.color)])),
    pngChunk('tRNS', Buffer.from([0, ...RAIN_STEPS.map(step => step.alpha)])),
    pngChunk('IDAT', deflateSync(rows)),
    pngChunk('IEND', new Uint8Array())
  ]);
}

function failure(status: number, cacheSeconds: number): Response {
  return new Response(null, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'Vercel-CDN-Cache-Control': `max-age=${cacheSeconds}`
    }
  });
}

export async function GET(request: Request): Promise<Response> {
  const tile = parseTile(request.url, Date.now());
  if (!tile) return failure(404, 60);

  try {
    const band = gridBand(tile.y);
    const url = rainFileUrl(tile.run, tile.hour);
    const values = await readRain(url, band, AbortSignal.timeout(SOURCE_TIMEOUT_MS));
    const png = toPng(drawTile(values, band.start, tile.x, tile.y));
    return new Response(new Uint8Array(png), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': `public, max-age=${DAY}, immutable`,
        'Vercel-CDN-Cache-Control': `max-age=${2 * DAY}`
      }
    });
  } catch (error) {
    console.error('Precipitation tile failed', error);
    return failure(502, 30);
  }
}
