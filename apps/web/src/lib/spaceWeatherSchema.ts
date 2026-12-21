// The contract of /api/space-weather, shared by the function and the weather page.
import * as z from 'zod/mini';

export const kpKindSchema = z.enum(['observed', 'estimated', 'predicted']);

export const spaceWeatherResponseSchema = z.object({
  updatedAt: z.string(),
  /** The planetary Kp index for 3-hour periods, oldest first: from a day ago to the forecast's end. */
  kp: z.array(
    z.object({
      /** ISO time in UTC: the start of the 3-hour period. */
      time: z.string(),
      /** 0–9, in thirds: 2.33 is "2+", 2.67 is "3-". */
      kp: z.number().check(z.gte(0), z.lte(9)),
      kind: kpKindSchema
    })
  )
});

export type KpKind = z.infer<typeof kpKindSchema>;
export type SpaceWeatherResponse = z.infer<typeof spaceWeatherResponseSchema>;
export type KpPeriod = SpaceWeatherResponse['kp'][number];
