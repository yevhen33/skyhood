// Vercel Function: which hours the precipitation map can show (#290). The same for everyone.
// The CDN answers most requests, so Open-Meteo's storage never sees our users.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import * as z from 'zod/mini';
import { formatHour, LATEST_RUN_URL, parseHour } from '../src/lib/rainFile.js';
import { rainMapResponseSchema, type RainMapResponse } from '../src/lib/rainMapSchema.js';

const SOURCE_TIMEOUT_MS = 6000;
/** A new run comes every 6 hours; the first hour of the list changes with the clock. */
const CACHE_SECONDS = 5 * 60;
const ERROR_CACHE_SECONDS = 30;
const HOUR_MS = 60 * 60 * 1000;
const HOURS_AHEAD = 24;

const latestRunSchema = z.object({
  reference_time: z.string(),
  valid_times: z.array(z.string())
});

/** The current hour and the next day, as far as the run has them. */
export function toRainMap(data: unknown, now: number): RainMapResponse {
  const latest = latestRunSchema.parse(data);
  // A file is about the hour before its time.
  const inRun = new Set(latest.valid_times.map(time => formatHour(Date.parse(time) - HOUR_MS)));
  const run = latest.reference_time.slice(0, 13);
  const current = Math.floor(now / HOUR_MS) * HOUR_MS;
  const hours = Array.from({ length: HOURS_AHEAD + 1 }, (_, index) =>
    formatHour(current + index * HOUR_MS)
  ).filter(hour => inRun.has(hour) && parseHour(hour) >= parseHour(run));
  return rainMapResponseSchema.parse({ run, hours });
}

function json(body: RainMapResponse | { error: string }, status: number, cacheSeconds: number) {
  return Response.json(body, {
    status,
    headers: {
      // A browser or proxy keeps no error: "Retry" must reach us.
      'Cache-Control': status === 200 ? 'public, max-age=60' : 'no-store',
      'Vercel-CDN-Cache-Control': `max-age=${cacheSeconds}, stale-while-revalidate=${cacheSeconds}`
    }
  });
}

export async function GET(request: Request): Promise<Response> {
  // There are no parameters. Each made-up one would be a new cache entry and reach the source.
  if (new URL(request.url).search) return json({ error: 'unknown_parameter' }, 404, CACHE_SECONDS);

  try {
    const response = await fetch(LATEST_RUN_URL, {
      signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS)
    });
    if (!response.ok) throw new Error(`Status ${response.status}`);
    return json(toRainMap(await response.json(), Date.now()), 200, CACHE_SECONDS);
  } catch (error) {
    console.error('Precipitation map source failed', error);
    return json({ error: 'unavailable' }, 502, ERROR_CACHE_SECONDS);
  }
}
