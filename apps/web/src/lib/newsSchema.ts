// The contract of /api/news, shared by the function and the News page.
import * as z from 'zod/mini';

const eventFields = {
  id: z.string(),
  /** Severe enough to come first and stay longer. */
  isMajor: z.boolean(),
  /** ISO time: of the earthquake, the last known position of a storm, the start of anything else. */
  time: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  /** The event on the site of its source. */
  url: z.string().check(z.startsWith('https://'))
};

export const newsEventSchema = z.discriminatedUnion('type', [
  z.object({
    ...eventFields,
    type: z.literal('earthquake'),
    magnitude: z.number(),
    /** In English, as the source gives it. */
    place: z.string()
  }),
  z.object({
    ...eventFields,
    type: z.literal('storm'),
    name: z.string(),
    /** The strongest wind so far, m/s. */
    maxWind: z.number()
  }),
  z.object({
    ...eventFields,
    type: z.literal('flood'),
    /** ISO 3166 codes, so the app can name them in the user's language. */
    countries: z.array(z.string())
  }),
  z.object({
    ...eventFields,
    type: z.literal('wildfire'),
    countries: z.array(z.string()),
    /** Burned so far, hectares. */
    area: z.number()
  }),
  z.object({
    ...eventFields,
    type: z.literal('volcano'),
    name: z.string(),
    /** The country, in English. */
    place: z.optional(z.string())
  })
]);

export const ensoSchema = z.object({
  phase: z.enum(['elNino', 'laNina', 'neutral']),
  /** Watch: expected within months. Active: here now. Null in the neutral phase. */
  stage: z.nullable(z.enum(['watch', 'active'])),
  /** Date of the monthly report, YYYY-MM-DD. */
  issued: z.string(),
  url: z.string().check(z.startsWith('https://'))
});

/** A drought lasts months and covers whole regions, so it is a state, not an event in the list. */
export const droughtSchema = z.object({
  id: z.string(),
  countries: z.array(z.string()),
  /** YYYY-MM-DD */
  since: z.string(),
  url: z.string().check(z.startsWith('https://'))
});

const httpsUrl = z.string().check(z.startsWith('https://'));
/** In every language of the site. */
const textsSchema = z.object({ en: z.string(), uk: z.string(), ru: z.string() });

/** A section that an admin has opened (#387), beside the types of events. */
export const newsSectionSchema = z.object({ slug: z.string(), names: textsSchema });

/** Short news written in the admin panel. */
export const newsPostSchema = z.object({
  id: z.number(),
  section: z.string(),
  time: z.string(),
  titles: textsSchema,
  bodies: textsSchema,
  url: z.nullable(httpsUrl)
});

/** News of another site: only what leads there. In the language of that site. */
export const newsHeadlineSchema = z.object({
  section: z.string(),
  source: z.string(),
  title: z.string(),
  url: httpsUrl,
  time: z.string()
});

/** `gdacs`: floods, wildfires and droughts. */
export const NEWS_SOURCES = ['earthquakes', 'stormsAndVolcanoes', 'enso', 'gdacs'] as const;

export const newsResponseSchema = z.object({
  updatedAt: z.string(),
  /** Major events first, then the newest. */
  events: z.array(newsEventSchema),
  enso: z.nullable(ensoSchema),
  /** Optional: answers cached before droughts were added have none. */
  droughts: z.optional(z.array(droughtSchema)),
  // Optional, as the droughts. Sections without news are left out.
  sections: z.optional(z.array(newsSectionSchema)),
  /** The newest first, as the headlines. */
  posts: z.optional(z.array(newsPostSchema)),
  headlines: z.optional(z.array(newsHeadlineSchema)),
  /** Ids of the feeds that didn't answer: for the admin panel. */
  brokenFeeds: z.optional(z.array(z.number())),
  /** Sources that didn't answer: their events are missing from the list. */
  unavailable: z.array(z.enum(NEWS_SOURCES))
});

export type NewsEvent = z.infer<typeof newsEventSchema>;
export type Enso = z.infer<typeof ensoSchema>;
export type Drought = z.infer<typeof droughtSchema>;
export type NewsSection = z.infer<typeof newsSectionSchema>;
export type NewsPost = z.infer<typeof newsPostSchema>;
export type NewsHeadline = z.infer<typeof newsHeadlineSchema>;
export type NewsSource = (typeof NEWS_SOURCES)[number];
export type NewsResponse = z.infer<typeof newsResponseSchema>;

/** Seconds for which `/api/news` calls its answer fresh: less when a source or the staff's decisions are missing. */
export const FRESH_FOR_HEADER = 'X-Fresh-For';
