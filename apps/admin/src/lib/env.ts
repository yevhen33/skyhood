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
  const url = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY;
  return url && publishableKey ? { url, publishableKey } : null;
}

export function requireSupabaseEnv(): SupabaseEnv {
  const env = readSupabaseEnv();
  if (!env) {
    throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are not set');
  }
  return env;
}
