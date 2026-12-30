import type { CookieOptionsWithName } from '@supabase/ssr';

/** The panel has no Supabase in the browser, so no script of a page needs to read the session. */
export const SESSION_COOKIE_OPTIONS: CookieOptionsWithName = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production'
};
