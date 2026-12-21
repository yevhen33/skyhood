import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy, createNonce } from './lib/csp';
import { readSupabaseEnv } from './lib/env';
import { isActiveStaff } from './lib/access';
import { gate, toAal, type Visitor } from './lib/gate';

interface PendingCookie {
  name: string;
  value: string;
  options: Parameters<NextResponse['cookies']['set']>[2];
}

const NOBODY: Visitor = { signedIn: false, isStaff: false, aal: 'aal1' };

/**
 * Every page request: refresh the session, decide where the visitor may go, and set a CSP with a
 * fresh nonce. The database checks the role and the second factor again on every call.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const env = readSupabaseEnv();
  const pendingCookies: PendingCookie[] = [];
  const pendingHeaders: Record<string, string> = {};
  let visitor = NOBODY;

  if (env) {
    const supabase = createServerClient(env.url, env.publishableKey, {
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
    // Verifies the token's signature: a forged cookie gets no further.
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (claims) {
      const { data: access } = await supabase
        .from('user_access')
        .select('role, status, suspended_until')
        .eq('user_id', claims.sub)
        .maybeSingle();
      visitor = {
        signedIn: true,
        isStaff: access ? isActiveStaff(access) : false,
        aal: toAal(claims.aal)
      };
    }
  }

  const target = gate(request.nextUrl.pathname, visitor);
  const nonce = createNonce();
  const csp = contentSecurityPolicy({
    nonce,
    supabaseUrl: env?.url ?? null,
    isDev: process.env.NODE_ENV === 'development'
  });

  let response: NextResponse;
  if (target) {
    response = NextResponse.redirect(new URL(target, request.url));
  } else {
    const requestHeaders = new Headers(request.headers);
    // Next reads the nonce from the request's CSP and adds it to its own inline scripts.
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('Content-Security-Policy', csp);
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }

  response.headers.set('Content-Security-Policy', csp);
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
