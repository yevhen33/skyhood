// Vercel Function: the planetary Kp index from NOAA, the same for the whole planet (#162). The CDN
// answers most requests, so NOAA is asked at most once per CACHE_SECONDS and never sees our users.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import * as z from 'zod/mini';
import type { KpPeriod, SpaceWeatherResponse } from '../src/lib/spaceWeatherSchema.js';

// Observed, estimated and predicted 3-hour values. A US government work: public domain.
const KP_URL = 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json';

const SOURCE_TIMEOUT_MS = 6000;
/** NOAA estimates the current period every few minutes and renews the forecast twice a day. */
const CACHE_SECONDS = 15 * 60;
const ERROR_CACHE_SECONDS = 30;
const HISTORY_MS = 24 * 60 * 60 * 1000;

const recordSchema = z.object({
  // "2026-12-21T09:00:00", in UTC without a zone.
  time_tag: z.string().check(z.regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/)),
  kp: z.number().check(z.gte(0), z.lte(9)),
  observed: z.enum(['observed', 'estimated', 'predicted'])
});

/** Keeps the last day and the forecast. Odd records are skipped; none valid means a new format. */
export function toKp(data: unknown, now: number): KpPeriod[] {
  const records = z.array(z.unknown()).parse(data);
  const periods = records.flatMap(record => {
    const result = recordSchema.safeParse(record);
    if (!result.success) return [];
    const { time_tag, kp, observed } = result.data;
    return [{ time: `${time_tag}Z`, kp, kind: observed }];
  });
  if (periods.length === 0) throw new Error('Unknown Kp format');
  return periods
    .filter(({ time }) => Date.parse(time) >= now - HISTORY_MS)
    .sort((a, b) => a.time.localeCompare(b.time));
}

function json(
  body: SpaceWeatherResponse | { error: string },
  status: number,
  cacheSeconds: number
) {
  return Response.json(body, {
    status,
    headers: {
      // A browser or proxy keeps no error: "Retry" must reach us.
      'Cache-Control': status === 200 ? 'public, max-age=60' : 'no-store',
      'Vercel-CDN-Cache-Control': `max-age=${cacheSeconds}, stale-while-revalidate=${4 * cacheSeconds}`
    }
  });
}

export async function GET(request: Request): Promise<Response> {
  // There are no parameters. Each made-up one would be a new cache entry and reach NOAA.
  if (new URL(request.url).search) return json({ error: 'unknown_parameter' }, 404, CACHE_SECONDS);

  const now = Date.now();
  try {
    const response = await fetch(KP_URL, { signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Status ${response.status}`);
    const kp = toKp(await response.json(), now);
    return json({ updatedAt: new Date(now).toISOString(), kp }, 200, CACHE_SECONDS);
  } catch (error) {
    console.error('Space weather source failed', error);
    return json({ error: 'unavailable' }, 502, ERROR_CACHE_SECONDS);
  }
}
