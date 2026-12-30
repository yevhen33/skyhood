// Vercel Function: important natural events from public sources in one list. The CDN answers most
// requests; the sources are asked at most once per CACHE_SECONDS. Sources and rules: #67, #121.
// The `.js` extension is required: Vercel runs functions as ESM without bundling.
import * as z from 'zod/mini';
import { loadSectionNews, NO_SECTION_NEWS } from './_newsSections.js';
import {
  FRESH_FOR_HEADER,
  type Drought,
  type Enso,
  type NewsEvent,
  type NewsResponse,
  type NewsSource
} from '../src/lib/newsSchema.js';

// Every earthquake of the last 30 days from M 6.5 or with an impact alert, and some smaller ones.
const USGS_URL =
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson';
const EONET_URL = 'https://eonet.gsfc.nasa.gov/api/v3/events';
const WORLDVIEW_URL = 'https://worldview.earthdata.nasa.gov/';
// Floods, wildfires and droughts. Their data is under CC BY 4.0: docs/permissions/gdacs.md.
const GDACS_URL = 'https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH';
const ENSO_URL =
  'https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml';

const SOURCE_TIMEOUT_MS = 6000;
const CACHE_SECONDS = 15 * 60;
/** A missing source may be back soon. */
const PARTIAL_CACHE_SECONDS = 2 * 60;
const ERROR_CACHE_SECONDS = 30;
/** Staff decisions are a nicety: the news never waits long for them. */
const DECISIONS_TIMEOUT_MS = 2000;

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_EVENTS = 20;

const MIN_MAGNITUDE = 6.5;
const MAJOR_MAGNITUDE = 7;
const EARTHQUAKE_DAYS = 7;
const MAJOR_EARTHQUAKE_DAYS = 14;

/** Knots. Hurricane strength, and a major hurricane (category 3). */
const MIN_STORM_WIND = 64;
const MAJOR_STORM_WIND = 96;
const METRES_PER_SECOND_PER_KNOT = 1852 / 3600;
/** EONET closes a storm only 4–5 days after its last position, so that can't tell when it ended. */
const STORM_DAYS = 2;
const VOLCANO_DAYS = 14;
/** EONET sometimes has the same storm twice; names are used again only years later. */
const SAME_STORM_DAYS = 7;

/** A flood stays in the list while it lasts and a week after. */
const FLOOD_DAYS = 7;
/** Hectares. About one fire in two weeks is this large; the median is 8,000 ha. */
const MIN_FIRE_AREA = 50_000;
const FIRE_DAYS = 2;
/** GDACS renews droughts every ten days or so. */
const DROUGHT_DAYS = 30;
/** GDACS returns at most 100 events per page, and there are more small fires than that. */
const GDACS_PAGE_SIZE = 100;
const MAX_FIRE_PAGES = 3;
const ALERTS = new Set(['Orange', 'Red']);

const earthquakeSchema = z.object({
  id: z.string(),
  properties: z.object({
    type: z.string(),
    mag: z.nullable(z.number()),
    place: z.nullable(z.string()),
    time: z.number(),
    alert: z.nullable(z.string()),
    url: z.string().check(z.startsWith('https://')),
    ids: z.optional(z.nullable(z.string()))
  }),
  geometry: z.object({ coordinates: z.tuple([z.number(), z.number()], z.number()) })
});

const eonetEventSchema = z.object({
  id: z.string().check(z.regex(/^EONET_\d+$/)),
  title: z.string(),
  categories: z.array(z.object({ id: z.string() })),
  sources: z.array(z.object({ id: z.string(), url: z.string() })),
  geometry: z
    .array(
      z.object({
        date: z.iso.datetime(),
        type: z.literal('Point'),
        coordinates: z.tuple([z.number(), z.number()]),
        magnitudeValue: z.nullish(z.number()),
        magnitudeUnit: z.nullish(z.string())
      })
    )
    .check(z.minLength(1))
});

// GDACS times have no zone; they are UTC.
const gdacsTime = z.string().check(z.regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/));

const gdacsEventSchema = z.object({
  geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
  properties: z.object({
    eventtype: z.string(),
    eventid: z.number(),
    alertlevel: z.string(),
    episodealertlevel: z.string(),
    fromdate: gdacsTime,
    todate: gdacsTime,
    affectedcountries: z.array(z.object({ iso2: z.string() })),
    severitydata: z.object({ severity: z.number() }),
    url: z.object({ report: z.string().check(z.startsWith('https://')) })
  })
});

const featuresSchema = z.object({ features: z.array(z.unknown()) });
const eventsSchema = z.object({ events: z.array(z.unknown()) });

type EonetEvent = z.infer<typeof eonetEventSchema>;
type Storm = Extract<NewsEvent, { type: 'storm' }>;

/**
 * EONET can list one storm twice, and USGS changes the main id of an earthquake when another network
 * takes over: staff may have decided about the event under its other id.
 */
type ListedEvent = NewsEvent & { otherIds?: string[] };

async function request(
  url: string | URL,
  headers?: HeadersInit,
  signal = AbortSignal.timeout(SOURCE_TIMEOUT_MS)
): Promise<Response> {
  const response = await fetch(url, { headers, signal });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return response;
}

/** One odd record is skipped; if none fits, the format has changed and the source has failed. */
function parseEach<T>(records: unknown[], schema: z.ZodMiniType<T>, source: NewsSource): T[] {
  const results = records.map(record => schema.safeParse(record));
  const valid = results.flatMap(result => (result.success ? [result.data] : []));
  const skipped = records.length - valid.length;
  if (skipped > 0) {
    const reason = results.find(result => !result.success)?.error?.message;
    if (valid.length === 0) throw new Error(`Unknown format: ${reason}`);
    console.error(`News: skipped ${skipped} of ${records.length} records of ${source}`, reason);
  }
  return valid;
}

const isRecent = (time: number, days: number, now: number) => now - time <= days * DAY_MS;

export function toEarthquakes(body: unknown, now: number): ListedEvent[] {
  const { features } = featuresSchema.parse(body);
  return parseEach(features, earthquakeSchema, 'earthquakes').flatMap(
    ({ id, properties, geometry }): ListedEvent[] => {
      const { mag, alert, time, place, url, type, ids } = properties;
      // The feed also has explosions and the like.
      if (type !== 'earthquake' || mag === null) return [];
      const isMajor = mag >= MAJOR_MAGNITUDE || alert === 'orange' || alert === 'red';
      const isImportant = isMajor || mag >= MIN_MAGNITUDE || alert === 'yellow';
      const days = isMajor ? MAJOR_EARTHQUAKE_DAYS : EARTHQUAKE_DAYS;
      if (!isImportant || !isRecent(time, days, now)) return [];
      const [longitude, latitude] = geometry.coordinates;
      // ",us6000uezj,aka2026xvdqji,"
      const otherIds = ids?.split(',').filter(other => other !== '' && other !== id) ?? [];
      return [
        {
          ...(otherIds.length > 0 && { otherIds }),
          type: 'earthquake',
          id,
          isMajor,
          time: new Date(time).toISOString(),
          latitude,
          longitude,
          url,
          magnitude: mag,
          place: place ?? ''
        }
      ];
    }
  );
}

/** The storm's path on satellite images. The raw sources are plain-text files for sailors. */
function stormUrl(id: string, date: string): string {
  const day = date.slice(0, 10);
  return `${WORLDVIEW_URL}?t=${day}&e=${id},${day}`;
}

function toStorm({ id, title, geometry }: EonetEvent): Storm | null {
  const last = geometry.at(-1);
  const knots = Math.max(
    ...geometry.map(point => (point.magnitudeUnit === 'kts' ? (point.magnitudeValue ?? 0) : 0))
  );
  if (!last || knots < MIN_STORM_WIND) return null;
  const [longitude, latitude] = last.coordinates;
  return {
    type: 'storm',
    id,
    isMajor: knots >= MAJOR_STORM_WIND,
    time: last.date,
    latitude,
    longitude,
    url: stormUrl(id, last.date),
    // "Super Typhoon Ragasa": the kind depends on the ocean, the name is always the last part.
    name: title.replace(/^.*\b(?:Cyclone|Storm|Hurricane|Typhoon|Depression)\s+/i, ''),
    maxWind: Math.round(knots * METRES_PER_SECOND_PER_KNOT * 10) / 10
  };
}

function toVolcano({ id, title, geometry, sources }: EonetEvent): NewsEvent | null {
  const start = geometry[0];
  const url = sources.find(source => source.url.startsWith('https://'))?.url;
  if (!start || !url) return null;
  const [longitude, latitude] = start.coordinates;
  // "Karangtang Volcano, Indonesia"
  const [name = title, ...place] = title.split(', ');
  return {
    type: 'volcano',
    id,
    isMajor: false,
    time: start.date,
    latitude,
    longitude,
    url,
    name: name.replace(/ Volcano$/, ''),
    place: place.join(', ') || undefined
  };
}

/** Keeps the newest entry of each storm, with its strongest wind. */
function mergeStorms(storms: Storm[]): (Storm & { otherIds?: string[] })[] {
  const merged: (Storm & { otherIds?: string[] })[] = [];
  for (const storm of storms.toSorted((a, b) => b.time.localeCompare(a.time))) {
    const same = merged.find(
      ({ name, time }) =>
        name === storm.name && Date.parse(time) - Date.parse(storm.time) <= SAME_STORM_DAYS * DAY_MS
    );
    if (!same) merged.push({ ...storm });
    else {
      same.maxWind = Math.max(same.maxWind, storm.maxWind);
      same.isMajor ||= storm.isMajor;
      same.otherIds = [...(same.otherIds ?? []), storm.id];
    }
  }
  return merged;
}

export function toStormsAndVolcanoes(body: unknown, now: number): ListedEvent[] {
  const events = parseEach(eventsSchema.parse(body).events, eonetEventSchema, 'stormsAndVolcanoes');
  const ofCategory = (id: string) =>
    events.filter(event => event.categories.some(category => category.id === id));
  const storms = ofCategory('severeStorms').flatMap(event => toStorm(event) ?? []);
  const volcanoes = ofCategory('volcanoes').flatMap(event => toVolcano(event) ?? []);
  return [
    ...mergeStorms(storms).filter(({ time }) => isRecent(Date.parse(time), STORM_DAYS, now)),
    ...volcanoes.filter(({ time }) => isRecent(Date.parse(time), VOLCANO_DAYS, now))
  ];
}

export interface Gdacs {
  events: NewsEvent[];
  droughts: Drought[];
}

const utc = (time: string) => Date.parse(`${time}Z`);

/** Floods and wildfires go to the list, droughts beside it. Rules: issue #121. */
export function toGdacs(features: unknown[], now: number): Gdacs {
  const latest = new Map<number, z.infer<typeof gdacsEventSchema>>();
  // The search may return several episodes of one event; the newest knows the most.
  for (const feature of parseEach(features, gdacsEventSchema, 'gdacs')) {
    const { eventid, todate } = feature.properties;
    const known = latest.get(eventid);
    if (!known || utc(todate) > utc(known.properties.todate)) latest.set(eventid, feature);
  }
  const events: NewsEvent[] = [];
  const droughts: Drought[] = [];
  for (const { geometry, properties } of latest.values()) {
    const { eventtype, eventid, alertlevel, fromdate, todate, severitydata } = properties;
    const countries = [
      ...new Set(
        properties.affectedcountries
          .map(({ iso2 }) => iso2.toUpperCase())
          .filter(code => /^[A-Z]{2}$/.test(code))
      )
    ];
    const id = `GDACS_${eventtype}_${eventid}`;
    const url = properties.url.report;
    const ended = utc(todate);
    const [longitude, latitude] = geometry.coordinates;
    const common = {
      id,
      isMajor: alertlevel === 'Red',
      time: new Date(utc(fromdate)).toISOString(),
      latitude,
      longitude,
      url,
      countries
    };
    if (eventtype === 'FL' && ALERTS.has(alertlevel) && isRecent(ended, FLOOD_DAYS, now)) {
      events.push({ ...common, type: 'flood' });
    } else if (
      eventtype === 'WF' &&
      (ALERTS.has(alertlevel) || severitydata.severity >= MIN_FIRE_AREA) &&
      isRecent(ended, FIRE_DAYS, now)
    ) {
      events.push({ ...common, type: 'wildfire', area: Math.round(severitydata.severity) });
    } else if (
      eventtype === 'DR' &&
      // The level of the latest episode: the drought as it is now.
      ALERTS.has(properties.episodealertlevel) &&
      isRecent(ended, DROUGHT_DAYS, now)
    ) {
      droughts.push({ id, countries, since: fromdate.slice(0, 10), url });
    }
  }
  return { events, droughts: droughts.toSorted((a, b) => a.since.localeCompare(b.since)) };
}

/** Reads the status out of NOAA's monthly report, which exists only as a web page. */
export function toEnso(html: string): Enso {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&ntilde;|&#241;/gi, 'n')
    .replaceAll('ñ', 'n')
    .replace(/&nbsp;|\s+/g, ' ')
    .replace(/ {2,}/g, ' ');
  const status = /ENSO Alert System Status: (.{0,120})/.exec(text)?.[1];
  const issued = /\b(\d{1,2} [A-Z][a-z]+ 20\d\d)\b/.exec(text)?.[1];
  const issuedTime = Date.parse(`${issued} UTC`);
  if (status === undefined || Number.isNaN(issuedTime)) throw new Error('No ENSO status found');
  const common = { issued: new Date(issuedTime).toISOString().slice(0, 10), url: ENSO_URL };

  // "Final El Nino Advisory / La Nina Watch": the first one has ended.
  const alerts = [...status.matchAll(/(Final )?(El Nino|La Nina) (Watch|Advisory)/g)];
  const alert = alerts.find(([, final]) => !final);
  if (alert) {
    return {
      ...common,
      phase: alert[2] === 'El Nino' ? 'elNino' : 'laNina',
      stage: alert[3] === 'Watch' ? 'watch' : 'active'
    };
  }
  if (alerts.length === 0 && !/^\s*Not Active/i.test(status)) {
    throw new Error(`Unknown ENSO status: ${status}`);
  }
  return { ...common, phase: 'neutral', stage: null };
}

async function fetchEarthquakes(now: number): Promise<ListedEvent[]> {
  return toEarthquakes(await (await request(USGS_URL)).json(), now);
}

async function fetchStormsAndVolcanoes(now: number): Promise<ListedEvent[]> {
  const url = new URL(EONET_URL);
  url.search = new URLSearchParams({
    category: 'severeStorms,volcanoes',
    status: 'all',
    days: String(VOLCANO_DAYS + SAME_STORM_DAYS)
  }).toString();
  return toStormsAndVolcanoes(await (await request(url)).json(), now);
}

/** GDACS asks API users to be known, and an address helps if something goes wrong. */
const GDACS_HEADERS = { 'User-Agent': 'Skyhood (+https://github.com/yevhen33/skyhood)' };

async function searchGdacs(
  params: Record<string, string>,
  signal?: AbortSignal
): Promise<unknown[]> {
  const url = new URL(GDACS_URL);
  url.search = new URLSearchParams({ ...params, pagesize: String(GDACS_PAGE_SIZE) }).toString();
  const response = await request(url, GDACS_HEADERS, signal);
  // "No events" is an empty answer.
  if (response.status === 204) return [];
  return featuresSchema.parse(await response.json()).features;
}

const day = (time: number) => new Date(time).toISOString().slice(0, 10);

/** `isPartial`: a search or a page of it failed, so some events may be missing. */
async function fetchGdacs(now: number): Promise<Gdacs & { isPartial: boolean }> {
  const fires = async () => {
    const all: unknown[] = [];
    // One deadline for all pages: the whole answer waits for the slowest source.
    const deadline = AbortSignal.timeout(SOURCE_TIMEOUT_MS);
    for (let page = 1; page <= MAX_FIRE_PAGES; page++) {
      let features: unknown[];
      try {
        features = await searchGdacs(
          {
            eventlist: 'WF',
            alertlevel: 'Green;Orange;Red',
            fromdate: day(now - FIRE_DAYS * DAY_MS),
            todate: day(now),
            pagenumber: String(page)
          },
          deadline
        );
      } catch (error) {
        if (page === 1) throw error;
        // Pages aren't sorted by size, so a large fire can be on the one that is missing.
        console.error(`GDACS wildfire page ${page} failed`, error);
        return { features: all, isComplete: false };
      }
      all.push(...features);
      if (features.length < GDACS_PAGE_SIZE) break;
    }
    return { features: all, isComplete: true };
  };
  // Floods and droughts don't depend on the wildfire pages, nor those on them.
  const [alerts, wildfires] = await Promise.allSettled([
    searchGdacs({
      eventlist: 'FL;DR',
      alertlevel: 'Orange;Red',
      fromdate: day(now - DROUGHT_DAYS * DAY_MS),
      todate: day(now)
    }),
    fires()
  ]);
  if (alerts.status === 'rejected' && wildfires.status === 'rejected') throw alerts.reason;
  for (const result of [alerts, wildfires]) {
    if (result.status === 'rejected') console.error('GDACS search failed', result.reason);
  }
  const foundAlerts = alerts.status === 'fulfilled' ? alerts.value : [];
  const foundFires = wildfires.status === 'fulfilled' ? wildfires.value.features : [];
  return {
    ...toGdacs([...foundAlerts, ...foundFires], now),
    isPartial:
      alerts.status === 'rejected' || wildfires.status === 'rejected' || !wildfires.value.isComplete
  };
}

async function fetchEnso(): Promise<Enso> {
  return toEnso(await (await request(ENSO_URL)).text());
}

const decisionsSchema = z.array(
  z.object({ event_id: z.string(), decision: z.enum(['hidden', 'pinned']) })
);
export type NewsDecisions = z.infer<typeof decisionsSchema>;

/** Hidden and pinned events from the admin panel (#173). Without Supabase there are none. */
async function fetchDecisions(): Promise<NewsDecisions> {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  if (!url || !key) return [];
  const response = await fetch(`${url}/rest/v1/rpc/public_news_decisions`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: '{}',
    signal: AbortSignal.timeout(DECISIONS_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Decisions failed with status ${response.status}`);
  return decisionsSchema.parse(await response.json());
}

/**
 * Hidden events leave the list; pinned ones come first, in the order they already had. An event keeps
 * the id it was decided under, so that the admin panel finds it.
 */
export function applyDecisions(events: ListedEvent[], decisions: NewsDecisions): NewsEvent[] {
  const decided = new Map(decisions.map(({ event_id, decision }) => [event_id, decision]));
  const pinned: NewsEvent[] = [];
  const others: NewsEvent[] = [];
  for (const { otherIds = [], ...event } of events) {
    const ids = [event.id, ...otherIds];
    if (ids.some(id => decided.get(id) === 'hidden')) continue;
    const pinnedId = ids.find(id => decided.get(id) === 'pinned');
    if (pinnedId) pinned.push({ ...event, id: pinnedId });
    else others.push(event);
  }
  return [...pinned, ...others];
}

function json(body: NewsResponse | { error: string }, status: number, cacheSeconds: number) {
  return Response.json(body, {
    status,
    headers: {
      // A browser or proxy keeps no error: "Retry" must reach us.
      'Cache-Control': status === 200 ? 'public, max-age=30' : 'no-store',
      // The CDN keeps its own rule to itself, and _newsPage.ts should keep the page no longer than this.
      [FRESH_FOR_HEADER]: String(cacheSeconds),
      // The CDN's own rule: an old list is answered at once while it's being renewed.
      'Vercel-CDN-Cache-Control': `max-age=${cacheSeconds}, stale-while-revalidate=${4 * cacheSeconds}`
    }
  });
}

export async function GET(request: Request): Promise<Response> {
  // There are no parameters. Each made-up one would be a new cache entry and reach the sources.
  if (new URL(request.url).search) return json({ error: 'unknown_parameter' }, 404, CACHE_SECONDS);

  const now = Date.now();
  const unavailable: NewsSource[] = [];
  const orMissing = <T, F>(source: NewsSource, data: Promise<T>, fallback: F): Promise<T | F> =>
    data.catch((error: unknown) => {
      console.error(`News source failed: ${source}`, error);
      unavailable.push(source);
      return fallback;
    });
  let staffDataFailed = false;
  const [earthquakes, stormsAndVolcanoes, enso, gdacs, sections, decisions] = await Promise.all([
    orMissing('earthquakes', fetchEarthquakes(now), []),
    orMissing('stormsAndVolcanoes', fetchStormsAndVolcanoes(now), []),
    orMissing('enso', fetchEnso(), null),
    orMissing('gdacs', fetchGdacs(now), { events: [], droughts: [], isPartial: false }),
    loadSectionNews(now).catch((error: unknown) => {
      console.error('News sections failed', error);
      return { news: NO_SECTION_NEWS, isPartial: true };
    }),
    fetchDecisions().catch((error: unknown) => {
      // The news goes out without them, and the short cache asks again soon.
      console.error('News decisions failed', error);
      staffDataFailed = true;
      return [];
    })
  ]);
  // Its other events are shown, but people should know that some are missing.
  if (gdacs.isPartial) unavailable.push('gdacs');
  if (sections.isPartial) staffDataFailed = true;
  const hasSections = sections.news.sections.length > 0;
  if (unavailable.length === 4 && !gdacs.isPartial && !hasSections)
    return json({ error: 'unavailable' }, 502, ERROR_CACHE_SECONDS);

  const sorted = [...earthquakes, ...stormsAndVolcanoes, ...gdacs.events].sort(
    (a, b) => Number(b.isMajor) - Number(a.isMajor) || b.time.localeCompare(a.time)
  );
  const events = applyDecisions(sorted, decisions).slice(0, MAX_EVENTS);
  return json(
    {
      updatedAt: new Date(now).toISOString(),
      events,
      enso,
      droughts: gdacs.droughts,
      ...sections.news,
      unavailable
    },
    200,
    unavailable.length > 0 || staffDataFailed ? PARTIAL_CACHE_SECONDS : CACHE_SECONDS
  );
}
