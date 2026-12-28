import type { SupabaseClient, SupabaseClientOptions } from '@supabase/supabase-js';
import { SESSION_STORAGE_KEY } from '../lib/accounts';

export { SESSION_STORAGE_KEY };

let client: Promise<SupabaseClient> | undefined;

async function createSupabase(options: SupabaseClientOptions<'public'>): Promise<SupabaseClient> {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase is not configured');
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(url, key, options);
}

/** One client for the whole app, downloaded when an account page first needs it. */
export function getSupabase(): Promise<SupabaseClient> {
  client ??= createSupabase({
    // PKCE: the address Google returns to carries a one-time code, never the tokens themselves.
    auth: { flowType: 'pkce', storageKey: SESSION_STORAGE_KEY }
  }).catch((error: unknown) => {
    // A failed download must not be remembered.
    client = undefined;
    throw error;
  });
  return client;
}

/**
 * One more Realtime connection for the same person, for when 100 channels aren't enough. The session
 * stays with the main client. Whoever asks for it disconnects it.
 */
export async function openConnection(): Promise<SupabaseClient> {
  const main = await getSupabase();
  const connection = await createSupabase({
    accessToken: async () => (await main.auth.getSession()).data.session?.access_token ?? null
  });
  // Private channels refuse to join without the token.
  await connection.realtime.setAuth();
  return connection;
}
