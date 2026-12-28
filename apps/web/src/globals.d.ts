/** Commit SHA on Vercel, else the build time; injected by Vite `define`. */
declare const __BUILD_ID__: string;
/** Sentry environment: production, develop, preview, local or the Vite mode. */
declare const __SENTRY_ENVIRONMENT__: string;

interface ImportMetaEnv {
  /** Sentry DSN. Unset: error reporting and Web Vitals are off and Sentry isn't even loaded. */
  readonly VITE_SENTRY_DSN?: string;
  /** Share of page loads sending performance data (Web Vitals), 0–1. Default 0.1. */
  readonly VITE_SENTRY_TRACES_SAMPLE_RATE?: string;
  /** 'true' counts visits (lib/visits.ts). Vercel's production build sets it itself. */
  readonly VITE_COUNT_VISITS?: string;
  /** Supabase project. Unset: there are no accounts and the account page doesn't exist. */
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** 'true': accounts work, but only the address /account leads to them. */
  readonly VITE_ACCOUNTS_HIDDEN?: string;
  /** 'true' or '1' shows features still in progress (the chat, #76). Set locally and on dev only. */
  readonly VITE_EXPERIMENTS?: string;
}
