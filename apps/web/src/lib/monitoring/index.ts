// Production error reporting. Off unless VITE_SENTRY_DSN is set at build time.

import type * as SentryModuleNamespace from './sentry';

type SentryModule = typeof SentryModuleNamespace;

const dsn = import.meta.env.VITE_SENTRY_DSN;

let sentry: Promise<SentryModule | null> | undefined;

export function isMonitoringEnabled(): boolean {
  return Boolean(dsn);
}

/** The first screen of a slow phone needs the network for the weather. */
const START_DELAY_MS = 5000;

/** Starts Sentry a little later, or at once when there is an error to send. */
export function initMonitoring(): void {
  if (!dsn) return;
  setTimeout(load, START_DELAY_MS);
  window.addEventListener('error', captureEarly);
  window.addEventListener('unhandledrejection', captureEarly);
}

/** Uncaught errors before Sentry is there to see them itself. */
function captureEarly(event: ErrorEvent | PromiseRejectionEvent): void {
  const error: unknown = 'reason' in event ? event.reason : event.error;
  // Scripts of browser extensions and other sites hide theirs.
  if (!error) return;
  load();
  void sentry?.then(module => module?.capture(error, { message: 'Uncaught error' }));
}

function load(): void {
  if (!dsn || sentry) return;
  sentry = import('./sentry')
    .then(module => {
      module.start(dsn);
      // From here on Sentry listens by itself.
      window.removeEventListener('error', captureEarly);
      window.removeEventListener('unhandledrejection', captureEarly);
      return module;
    })
    .catch((error: unknown) => {
      // Ad blockers often block the SDK chunk or its endpoint; the app must keep working.
      console.warn('Error reporting is unavailable', error);
      return null;
    });
}

/** Logs an error and, when monitoring is on, sends it (scrubbed) to Sentry. */
export function reportError(
  message: string,
  error: unknown,
  context?: Record<string, unknown>
): void {
  console.error(message, error);
  load();
  void sentry?.then(module => module?.capture(error, { message, ...context }));
}
