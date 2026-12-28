// The grid of the ECMWF IFS model, O1280, and its drawing into map tiles. Only the function uses it.
//
// The rows lie between the poles, from north to south. A row near a pole has 20 points and each next
// one 4 more, up to the equator, so the points are everywhere about 9 km apart. All rows follow one
// another in a single list, and each starts at the prime meridian and goes east.
import { rainStep } from './rainScale.js';

const HALF = 1280;
const ROWS = 2 * HALF;
const POLAR_POINTS = 20;
export const GRID_POINTS = 6_599_680;

/** The only zoom of the tiles: at 512 px one pixel is about as large as the model's grid. */
export const TILE_ZOOM = 3;
export const TILE_SIZE = 512;
export const TILES_ACROSS = 2 ** TILE_ZOOM;

function rowLength(row: number): number {
  return POLAR_POINTS + 4 * (row < HALF ? row : ROWS - 1 - row);
}

function rowStart(row: number): number {
  return row <= HALF ? 2 * row * row + 18 * row : GRID_POINTS - rowStart(ROWS - row);
}

/** Row of a latitude, with a fraction between two rows. */
function rowAt(latitude: number): number {
  return HALF - 0.5 - (latitude * (ROWS + 0.5)) / 180;
}

/** Latitude at a height of the Web Mercator map, 0 at the top and 1 at the bottom. */
function mercatorLatitude(y: number): number {
  return (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
}

/** The part of the grid a row of tiles needs: whole rows, so that it is one piece of the file. */
export function gridBand(tileY: number): { start: number; end: number } {
  const first = Math.max(0, Math.floor(rowAt(mercatorLatitude(tileY / TILES_ACROSS))) - 1);
  const last = Math.min(
    ROWS - 1,
    Math.ceil(rowAt(mercatorLatitude((tileY + 1) / TILES_ACROSS))) + 1
  );
  return { start: rowStart(first), end: rowStart(last) + rowLength(last) };
}

/** Value at a place, between the four points around it. `values` begin at the point `start`. */
export function valueAt(
  values: Float32Array,
  start: number,
  latitude: number,
  longitude: number
): number {
  const position = rowAt(latitude);
  const row = Math.max(0, Math.min(ROWS - 2, Math.floor(position)));
  const south = Math.max(0, Math.min(1, position - row));
  const turn = (((longitude % 360) + 360) % 360) / 360;

  const inRow = (index: number) => {
    const length = rowLength(index);
    const offset = rowStart(index) - start;
    const point = Math.floor(turn * length);
    const east = turn * length - point;
    const west = values[offset + (point % length)] ?? 0;
    return west + east * ((values[offset + ((point + 1) % length)] ?? 0) - west);
  };
  return (1 - south) * inRow(row) + south * inRow(row + 1);
}

/** Steps of precipitation (see rainScale.ts), one byte for each pixel of the tile. */
export function drawTile(
  values: Float32Array,
  start: number,
  tileX: number,
  tileY: number
): Uint8Array {
  const pixels = new Uint8Array(TILE_SIZE * TILE_SIZE);
  for (let y = 0; y < TILE_SIZE; y++) {
    const latitude = mercatorLatitude((tileY + (y + 0.5) / TILE_SIZE) / TILES_ACROSS);
    for (let x = 0; x < TILE_SIZE; x++) {
      const longitude = ((tileX + (x + 0.5) / TILE_SIZE) / TILES_ACROSS) * 360 - 180;
      pixels[y * TILE_SIZE + x] = rainStep(valueAt(values, start, latitude, longitude));
    }
  }
  return pixels;
}
