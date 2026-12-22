export interface SupabaseEnv {
  url: string;
  publishableKey: string;
}

type Env = Record<string, string | undefined>;

/**
 * Server-only: the browser never talks to Supabase here, so nothing is exposed with a public prefix.
 * Locally the panel reads the weather app's variables from the shared .env.local.
 */
export function readSupabaseEnv(env: Env = process.env): SupabaseEnv | null {
  // An empty line copied from .env.example means "not set".
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY;
  return url && publishableKey ? { url, publishableKey } : null;
}

export function requireSupabaseEnv(): SupabaseEnv {
  const env = readSupabaseEnv();
  if (!env) {
    throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are not set');
  }
  return env;
}

/**
 * The weather app, whose /api/news the news section reads. Locally its dev server is the default.
 */
export function readWebUrl(env: Env = process.env): string | null {
  const value =
    env.SKYHOOD_WEB_URL || (env.NODE_ENV === 'development' ? 'http://localhost:8008' : '');
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.hostname === 'localhost' ? url.origin : null;
  } catch {
    return null;
  }
}
