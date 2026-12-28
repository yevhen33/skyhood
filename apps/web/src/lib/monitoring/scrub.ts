// Removes personal data from monitoring events before they leave the browser.
// Kept free of Sentry imports so it's unit-tested without loading the SDK.

/** Query strings carry coordinates and search text; fragments can carry anything. */
export function stripQuery(url: string): string {
  const end = url.search(/[?#]/);
  return end === -1 ? url : url.slice(0, end);
}

/** The address of a city's page tells which city someone looks at. */
function hideCity(text: string): string {
  return text.replace(/(\/search\/)[^/?#\s]+/g, '$1[id]');
}

/**
 * Sentry describes an element with its labels, and ours name friends and cities. Everything from the
 * first label on goes: a label can hold any character, so its end can't be found.
 */
function cutLabels(text: string): string {
  return text.replace(/\[(?:aria-label|title|alt|name|type)=.*$/s, '');
}

const scrubUrl = (url: string): string => hideCity(stripQuery(url));

export interface BreadcrumbLike {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
}

/** Drops console breadcrumbs, labels of clicked elements, query strings and cities. */
export function scrubBreadcrumb<T extends BreadcrumbLike>(breadcrumb: T): T | null {
  // Console output can include anything the app logged, form data included.
  if (breadcrumb.category === 'console') return null;
  const scrubbed: T = { ...breadcrumb };
  if (breadcrumb.category?.startsWith('ui.') && breadcrumb.message !== undefined) {
    scrubbed.message = cutLabels(breadcrumb.message);
  }
  if (!breadcrumb.data) return scrubbed;

  const data = { ...breadcrumb.data };
  for (const key of ['url', 'from', 'to']) {
    if (typeof data[key] === 'string') data[key] = scrubUrl(data[key]);
  }
  return { ...scrubbed, data };
}

export interface EventLike {
  transaction?: string;
  request?: {
    url?: string;
    query_string?: unknown;
    cookies?: unknown;
    headers?: Record<string, string>;
    data?: unknown;
  };
  user?: unknown;
  breadcrumbs?: BreadcrumbLike[];
  contexts?: Record<string, unknown>;
}

/**
 * Sentry looks up the sender's city from the connection for an event with no `user.geo`, even
 * when told not to keep the IP (checked on 2026-12-21). An empty one leaves nothing to look up.
 */
const NO_USER = { geo: {} };

/** No user or location, no cookies or headers, no query strings or cities, scrubbed breadcrumbs. */
export function scrubEvent<T extends EventLike>(event: T): T {
  const scrubbed: T = { ...event, user: NO_USER };
  if (event.transaction !== undefined) scrubbed.transaction = scrubUrl(event.transaction);
  if (event.contexts) {
    // The time zone and the locale tell the region the person is in.
    scrubbed.contexts = { ...event.contexts };
    delete scrubbed.contexts.culture;
  }
  if (event.request) {
    scrubbed.request = {
      url: event.request.url === undefined ? undefined : scrubUrl(event.request.url)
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
  name?: string;
  attributes?: Record<string, unknown>;
}

const URL_KEYS = new Set(['url', 'http.url', 'url.full']);
const QUERY_KEYS = new Set(['http.query', 'url.query']);
/** The region the person is in (time zone, locale), and details of the device and its connection. */
const DROPPED_GROUPS = ['culture.', 'device.', 'network.connection.'];

const isKept = (key: string): boolean =>
  !QUERY_KEYS.has(key) && !DROPPED_GROUPS.some(group => key.startsWith(group));

function scrubAttribute(key: string, value: unknown): unknown {
  if (typeof value !== 'string') return value;
  // Any of them can hold an element or a page: the slowest click, the largest picture, the page's name.
  return URL_KEYS.has(key) ? scrubUrl(value) : hideCity(cutLabels(value));
}

/** Spans are named after a page, a request with its full URL, or an element. */
export function scrubSpan<T extends SpanLike>(span: T): T {
  const scrubbed: T = { ...span };
  if (span.name !== undefined) scrubbed.name = scrubUrl(cutLabels(span.name));
  if (span.attributes) {
    scrubbed.attributes = Object.fromEntries(
      Object.entries(span.attributes)
        .filter(([key]) => isKept(key))
        .map(([key, value]) => [key, scrubAttribute(key, value)])
    );
  }
  return scrubbed;
}
