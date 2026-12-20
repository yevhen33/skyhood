/** ISO timestamp of the build, injected by Vite `define`. */
declare const __BUILD_ID__: string;

interface ImportMetaEnv {
  /** Sentry DSN. Unset: error reporting and Web Vitals are off and Sentry isn't even loaded. */
  readonly VITE_SENTRY_DSN?: string;
  /** Share of page loads sending performance data (Web Vitals), 0–1. Default 0.1. */
  readonly VITE_SENTRY_TRACES_SAMPLE_RATE?: string;
  /** Supabase project. Unset: there are no accounts and the account page doesn't exist. */
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}
