import { drawTile, GRID_POINTS, gridBand, TILE_SIZE, TILES_ACROSS, valueAt } from './rainGrid';
import { RAIN_STEPS, rainStep } from './rainScale';

/** The whole grid with a value that depends on the place. */
function makeGrid(value: (latitude: number, longitude: number) => number): Float32Array {
  const values = new Float32Array(GRID_POINTS);
  let index = 0;
  for (let row = 0; row < 2560; row++) {
    const points = 20 + 4 * Math.min(row, 2559 - row);
    const latitude = ((1279.5 - row) * 180) / 2560.5;
    for (let point = 0; point < points; point++) {
      values[index++] = value(latitude, (point / points) * 360);
    }
  }
  expect(index).toBe(GRID_POINTS);
  return values;
}

it('finds the value of a place on the whole planet', () => {
  const latitudes = makeGrid(latitude => latitude);
  const longitudes = makeGrid((_, longitude) => longitude);
  for (const [latitude, longitude] of [
    [50.45, 30.52],
    [-33.87, 151.2],
    [40.71, 286],
    [0, 180],
    [84, 10]
  ] as const) {
    expect(valueAt(latitudes, 0, latitude, longitude)).toBeCloseTo(latitude, 1);
    expect(valueAt(longitudes, 0, latitude, longitude)).toBeCloseTo(longitude, 1);
  }
  expect(valueAt(longitudes, 0, 50, -74)).toBeCloseTo(286, 1);
});

it('reads only whole rows a tile needs, and all of them', () => {
  for (let tileY = 0; tileY < TILES_ACROSS; tileY++) {
    const { start, end } = gridBand(tileY);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeLessThanOrEqual(GRID_POINTS);
    // A point outside of the band would be undefined, count as 0 and leave a hole.
    const pixels = drawTile(new Float32Array(end - start).fill(5), start, 4, tileY);
    expect(pixels.every(step => step === rainStep(5))).toBe(true);
  }
});

it('puts rain where it falls', () => {
  // Rain only east of 30° and north of 50°: the tile covers 0–45° E and 41–66.5° N.
  const { start, end } = gridBand(2);
  const grid = makeGrid((lat, lon) => (lat > 50 && lon > 30 && lon < 44 ? 2 : 0));
  const pixels = drawTile(grid.subarray(start, end), start, 4, 2);
  const at = (x: number, y: number) => pixels[y * TILE_SIZE + x];
  expect(at(400, 100)).toBe(rainStep(2));
  expect(at(300, 100)).toBe(0);
  expect(at(400, 500)).toBe(0);
});

it('counts no step for a trace of rain and the last one for a downpour', () => {
  expect(rainStep(0)).toBe(0);
  expect(rainStep(0.09)).toBe(0);
  expect(rainStep(0.1)).toBe(1);
  expect(rainStep(100)).toBe(RAIN_STEPS.length);
  expect(rainStep(NaN)).toBe(0);
});
