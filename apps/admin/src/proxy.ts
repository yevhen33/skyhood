import { createServerClient } from '@supabase/ssr';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy, createNonce } from './lib/csp';
import { readSupabaseEnv } from './lib/env';
import { gateBySession, toAal, UNAVAILABLE_PATH, type Session } from './lib/gate';
import { SESSION_COOKIE_OPTIONS } from './lib/supabase/cookieOptions';

interface PendingCookie {
  name: string;
  value: string;
  options: Parameters<NextResponse['cookies']['set']>[2];
}

const NO_SESSION: Session = { signedIn: false, aal: 'aal1' };

/** While the visitor looks at an empty screen. */
const CHECK_TIMEOUT_MS = 5000;

/**
 * The session, from the token alone (signature verified locally): no database call, so navigation
 * stays fast. Null when even the token can't be read, which is not the same as having no session.
 * The role is checked by the page layout and the database, not here.
 */
async function checkSession(
  supabase: ReturnType<typeof createServerClient>
): Promise<Session | null> {
  const { data, error } = await supabase.auth.getClaims();
  if (isAuthRetryableFetchError(error)) {
    console.error('Checking the session failed', error.message);
    return null;
  }
  const claims = data?.claims;
  if (!claims) return NO_SESSION;
  return { signedIn: true, aal: toAal(claims.aal) };
}

/** Refreshing a session repeats failed requests for up to 30 seconds, whatever the signal says. */
function timedOut(deadline: AbortSignal): Promise<null> {
  return new Promise(resolve => {
    deadline.addEventListener('abort', () => resolve(null), { once: true });
  });
}

/** Next reads the nonce from the request's CSP and adds it to its own inline scripts. */
function headersWithNonce(request: NextRequest, nonce: string, csp: string): Headers {
  const headers = new Headers(request.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  return headers;
}

function withCsp(response: NextResponse, csp: string): NextResponse {
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

/**
 * Every page request: refresh the session, decide where the visitor may go, and set a CSP with a
 * fresh nonce. The database checks the role and the second factor again on every call.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const env = readSupabaseEnv();
  const nonce = createNonce();
  const csp = contentSecurityPolicy({
    nonce,
    supabaseUrl: env?.url ?? null,
    isDev: process.env.NODE_ENV === 'development'
  });

  // Prefetches (hovering over a link) render the same protected pages, and those pages gate
  // themselves on the server. Checking the session and the role here too would hit the database on
  // every hover, which is most of the waiting before a click. Skip it and let the page gate itself.
  if (
    request.headers.get('next-router-prefetch') !== null ||
    request.headers.get('purpose') === 'prefetch'
  ) {
    const headers = headersWithNonce(request, nonce, csp);
    return withCsp(NextResponse.next({ request: { headers } }), csp);
  }

  const pendingCookies: PendingCookie[] = [];
  const pendingHeaders: Record<string, string> = {};
  let session = NO_SESSION;
  let isUnavailable = false;

  if (env) {
    const deadline = AbortSignal.timeout(CHECK_TIMEOUT_MS);
    const supabase = createServerClient(env.url, env.publishableKey, {
      // Its own retries take up to 7 seconds with an empty screen; the page has a retry button.
      db: { retry: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: deadline }) },
      cookieOptions: SESSION_COOKIE_OPTIONS,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const cookie of cookiesToSet) {
            request.cookies.set(cookie.name, cookie.value);
            pendingCookies.push(cookie);
          }
          Object.assign(pendingHeaders, headers);
        }
      }
    });
    const checked = await Promise.race([checkSession(supabase), timedOut(deadline)]);
    isUnavailable = checked === null;
    session = checked ?? NO_SESSION;
  }

  const target = isUnavailable ? null : gateBySession(request.nextUrl.pathname, session);

  let response: NextResponse;
  if (target) {
    response = NextResponse.redirect(new URL(target, request.url));
  } else {
    const requestHeaders = headersWithNonce(request, nonce, csp);
    // An action checks access itself and answers in its form, so that what was typed there stays.
    response =
      isUnavailable && !request.headers.has('next-action')
        ? NextResponse.rewrite(new URL(UNAVAILABLE_PATH, request.url), {
            status: 503,
            request: { headers: requestHeaders }
          })
        : NextResponse.next({ request: { headers: requestHeaders } });
  }

  withCsp(response, csp);
  for (const { name, value, options } of pendingCookies) {
    response.cookies.set(name, value, options);
  }
  for (const [key, value] of Object.entries(pendingHeaders)) {
    response.headers.set(key, value);
  }
  return response;
}

// Prefetches go through it too: they render the same protected pages.
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)']
};
