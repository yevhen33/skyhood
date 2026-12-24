// The contract of /api/rain-map and /api/rain-tile, shared by the functions and the map.
import * as z from 'zod/mini';

/** Model runs, UTC: "2026-12-24T06". */
export const RUN_PATTERN = /^\d{4}-\d\d-\d\dT(?:00|06|12|18)$/;
/** UTC hours: "2026-12-24T14". */
export const HOUR_PATTERN = /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3])$/;

export const rainMapResponseSchema = z.object({
  run: z.string().check(z.regex(RUN_PATTERN)),
  /** The current hour and those of the next day. Each is the start of the hour it rains in. */
  hours: z.array(z.string().check(z.regex(HOUR_PATTERN))).check(z.minLength(1))
});

export type RainMapResponse = z.infer<typeof rainMapResponseSchema>;
