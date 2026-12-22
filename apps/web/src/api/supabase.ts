import type { SupabaseClient } from '@supabase/supabase-js';
import { SESSION_STORAGE_KEY } from '../lib/accounts';

export { SESSION_STORAGE_KEY };

let client: Promise<SupabaseClient> | undefined;

async function createSupabase(): Promise<SupabaseClient> {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase is not configured');
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(url, key, {
    // PKCE: the address Google returns to carries a one-time code, never the tokens themselves.
    auth: { flowType: 'pkce', storageKey: SESSION_STORAGE_KEY }
  });
}

/** One client for the whole app, downloaded when an account page first needs it. */
export function getSupabase(): Promise<SupabaseClient> {
  client ??= createSupabase().catch((error: unknown) => {
    // A failed download must not be remembered.
    client = undefined;
    throw error;
  });
  return client;
}
