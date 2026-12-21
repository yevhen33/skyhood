// Removes personal data from monitoring events before they leave the browser.
// Kept free of Sentry imports so it's unit-tested without loading the SDK.

/** Query strings carry coordinates and search text; fragments can carry anything. */
export function stripQuery(url: string): string {
  const end = url.search(/[?#]/);
  return end === -1 ? url : url.slice(0, end);
}

export interface BreadcrumbLike {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
}

/** Drops console breadcrumbs and strips query strings from request breadcrumbs. */
export function scrubBreadcrumb<T extends BreadcrumbLike>(breadcrumb: T): T | null {
  // Console output can include anything the app logged, form data included.
  if (breadcrumb.category === 'console') return null;
  if (!breadcrumb.data) return breadcrumb;

  const data = { ...breadcrumb.data };
  for (const key of ['url', 'from', 'to']) {
    if (typeof data[key] === 'string') data[key] = stripQuery(data[key]);
  }
  return { ...breadcrumb, data };
}

export interface EventLike {
  request?: {
    url?: string;
    query_string?: unknown;
    cookies?: unknown;
    headers?: Record<string, string>;
    data?: unknown;
  };
  user?: unknown;
  breadcrumbs?: BreadcrumbLike[];
  contexts?: { culture?: Record<string, unknown> } & Record<string, unknown>;
}

/**
 * Sentry looks up the sender's city from the connection for an event with no `user.geo`, even
 * when told not to keep the IP (checked on 2026-12-21). An empty one leaves nothing to look up.
 */
const NO_USER = { geo: {} };

/** No user or location, no cookies or headers, no query strings, scrubbed breadcrumbs. */
export function scrubEvent<T extends EventLike>(event: T): T {
  const scrubbed: T = { ...event, user: NO_USER };
  if (event.contexts?.culture) {
    // The time zone tells the region the person is in.
    const culture = { ...event.contexts.culture };
    delete culture.timezone;
    scrubbed.contexts = { ...event.contexts, culture };
  }
  if (event.request) {
    scrubbed.request = {
      url: event.request.url === undefined ? undefined : stripQuery(event.request.url)
    };
  }
  if (event.breadcrumbs) {
    scrubbed.breadcrumbs = event.breadcrumbs
      .map(breadcrumb => scrubBreadcrumb(breadcrumb))
      .filter((breadcrumb): breadcrumb is BreadcrumbLike => breadcrumb !== null);
  }
  return scrubbed;
}

export interface SpanLike {
  /** Classic span JSON (spans inside transaction events). */
  description?: string;
  data?: Record<string, unknown>;
  /** Streamed span JSON (beforeSendSpan). */
  name?: string;
  attributes?: Record<string, unknown>;
}

const URL_KEYS = new Set(['url', 'http.url', 'url.full']);
const QUERY_KEYS = new Set(['http.query', 'url.query']);

function scrubSpanFields(fields: Record<string, unknown> | undefined) {
  if (!fields) return fields;
  return Object.fromEntries(
    Object.entries(fields)
      .filter(([key]) => !QUERY_KEYS.has(key))
      .map(([key, value]) => [
        key,
        URL_KEYS.has(key) && typeof value === 'string' ? stripQuery(value) : value
      ])
  );
}

/** Request spans (http.client) are named after the full URL, coordinates included. */
export function scrubSpan<T extends SpanLike>(span: T): T {
  const scrubbed: T = { ...span };
  if (span.description !== undefined) scrubbed.description = stripQuery(span.description);
  if (span.name !== undefined) scrubbed.name = stripQuery(span.name);
  if (span.data) scrubbed.data = scrubSpanFields(span.data);
  if (span.attributes) scrubbed.attributes = scrubSpanFields(span.attributes);
  return scrubbed;
}

/** Transaction events: the page-load span tree plus the usual event fields. */
export function scrubTransaction<T extends EventLike & { spans?: SpanLike[] }>(event: T): T {
  const scrubbed = scrubEvent(event);
  if (event.spans) scrubbed.spans = event.spans.map(span => scrubSpan(span));
  return scrubbed;
}
