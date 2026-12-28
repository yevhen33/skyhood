// Loaded on demand by ./index.ts, only when a DSN is configured: without one, the SDK
// never reaches the browser.
import {
  browserTracingIntegration,
  captureException,
  init,
  type Breadcrumb,
  type ErrorEvent
} from '@sentry/react';
import { scrubBreadcrumb, scrubEvent, scrubSpan } from './scrub';

const DEFAULT_TRACES_SAMPLE_RATE = 0.1;

function tracesSampleRate(raw: string | undefined): number {
  const rate = raw === undefined ? DEFAULT_TRACES_SAMPLE_RATE : Number(raw);
  return Number.isFinite(rate) && rate >= 0 && rate <= 1 ? rate : DEFAULT_TRACES_SAMPLE_RATE;
}

export function start(dsn: string): void {
  init({
    dsn,
    release: __BUILD_ID__,
    environment: __SENTRY_ENVIRONMENT__,
    // Collect nothing about the user or requests; beforeSend* below scrubs what's left.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false
    },
    // Page-load spans carry Web Vitals (LCP, INP, CLS) to Sentry's performance view.
    // Without BrowserSession: it reports every visit, and the privacy page promises only a sample.
    integrations: defaults => [
      ...defaults.filter(({ name }) => name !== 'BrowserSession'),
      browserTracingIntegration()
    ],
    tracesSampleRate: tracesSampleRate(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE),
    beforeBreadcrumb: (breadcrumb: Breadcrumb) => scrubBreadcrumb(breadcrumb),
    beforeSend: (event: ErrorEvent) => scrubEvent(event),
    // Page loads are sent as separate spans: the SDK ignores beforeSendTransaction then.
    beforeSendSpan: span => scrubSpan(span)
  });
}

export function capture(error: unknown, context?: Record<string, unknown>): void {
  captureException(error, context ? { extra: context } : undefined);
}
