// Reads precipitation from Open-Meteo's open data on AWS. Only the functions use it.
// @openmeteo/file-reader is under the GPL: it must stay on the server and never get into the bundle
// that browsers download (rainFile.test.ts checks that).
import { OmDataType, OmFileReader } from '@openmeteo/file-reader';
import { GRID_POINTS } from './rainGrid.js';

const MODEL_URL = 'https://openmeteo.s3.amazonaws.com/data_spatial/ecmwf_ifs';
export const LATEST_RUN_URL = `${MODEL_URL}/latest.json`;

const HOUR_MS = 60 * 60 * 1000;
/** The list of a file's contents is at its end. More of it at once saves a request for each entry. */
const TAIL_BYTES = 64 * 1024;
/** One large piece instead of many small ones: every request crosses the ocean. */
const MAX_PIECE = 4n * 1024n * 1024n;
const MERGE_GAP = 1024n * 1024n;

/** "2026-12-24T14" → milliseconds. */
export function parseHour(hour: string): number {
  return Date.parse(`${hour}:00:00Z`);
}

export function formatHour(time: number): string {
  return new Date(time).toISOString().slice(0, 13);
}

/** Files hold the sum of the hour that ends at their time, so an hour is in the file of the next. */
export function rainFileUrl(run: string, hour: string): string {
  const end = formatHour(parseHour(hour) + HOUR_MS);
  return `${MODEL_URL}/${run.slice(0, 10).replaceAll('-', '/')}/${run.slice(11)}00Z/${end}00.om`;
}

async function fetchRange(url: string, range: string, signal: AbortSignal) {
  const response = await fetch(url, { headers: { Range: `bytes=${range}` }, signal });
  const total = Number(response.headers.get('Content-Range')?.split('/')[1]);
  // Without a range it would be the whole file, over 100 MB.
  if (response.status !== 206 || !(total > 0)) {
    await response.body?.cancel();
    throw new Error(`Status ${response.status} for a part of the file`);
  }
  return { bytes: new Uint8Array(await response.arrayBuffer()), total };
}

/** Precipitation of one hour in mm for the points from `start` to `end`. */
export async function readRain(
  url: string,
  { start, end }: { start: number; end: number },
  signal: AbortSignal
): Promise<Float32Array> {
  const tail = await fetchRange(url, `-${TAIL_BYTES}`, signal);
  const tailStart = tail.total - tail.bytes.length;
  const file = await OmFileReader.create({
    count: () => Promise.resolve(tail.total),
    close: () => Promise.resolve(),
    getBytes: async (offset, size) =>
      offset >= tailStart
        ? tail.bytes.slice(offset - tailStart, offset - tailStart + size)
        : (await fetchRange(url, `${offset}-${offset + size - 1}`, signal)).bytes
  });
  const rain = await file.getChildByName('precipitation');
  const [rows, points] = rain?.getDimensions() ?? [];
  if (!rain || rows !== 1 || points !== GRID_POINTS) throw new Error('Unknown grid');
  return rain.read({
    type: OmDataType.FloatArray,
    ranges: [
      { start: 0, end: 1 },
      { start, end }
    ],
    ioSizeMax: MAX_PIECE,
    ioSizeMerge: MERGE_GAP
  });
}
