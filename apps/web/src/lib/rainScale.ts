// Steps of the precipitation map, shared by the function that draws it and the map's legend. Colors
// of data, not of the interface: the same in both themes, readable on a light and on a dark map.

interface RainStep {
  /** The least precipitation of the step, mm per hour. */
  from: number;
  color: readonly [red: number, green: number, blue: number];
  /** 0–255: drizzle lets the map through. */
  alpha: number;
}

export const RAIN_STEPS: readonly RainStep[] = [
  { from: 0.1, color: [126, 178, 255], alpha: 120 },
  { from: 0.3, color: [92, 150, 255], alpha: 160 },
  { from: 0.7, color: [54, 112, 245], alpha: 190 },
  { from: 1.5, color: [28, 78, 216], alpha: 210 },
  { from: 3, color: [90, 60, 200], alpha: 220 },
  { from: 6, color: [150, 50, 190], alpha: 230 },
  { from: 12, color: [210, 60, 140], alpha: 235 },
  { from: 25, color: [250, 180, 40], alpha: 240 }
];

/** 0 for no precipitation, then 1 for the first step and so on. */
export function rainStep(millimeters: number): number {
  let step = 0;
  while (step < RAIN_STEPS.length && millimeters >= (RAIN_STEPS[step]?.from ?? Infinity)) step++;
  return step;
}
