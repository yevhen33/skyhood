import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { requireSupabaseEnv } from '../env';
import { SESSION_COOKIE_OPTIONS } from './cookieOptions';

const REQUEST_TIMEOUT_MS = 8000;

/** For server components, server actions and route handlers, with the staff member's own session. */
export async function createClient() {
  // Cookies first: it marks the page as per-request, so the build doesn't try to render it ahead.
  const cookieStore = await cookies();
  const { url, publishableKey } = requireSupabaseEnv();
  return createServerClient(url, publishableKey, {
    // A database that is silent must not hold a page or a form until the platform gives up.
    db: { retry: false, timeout: REQUEST_TIMEOUT_MS },
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: cookiesToSet => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server components can't set cookies; the proxy refreshes the session before they render.
        }
      }
    }
  });
}
