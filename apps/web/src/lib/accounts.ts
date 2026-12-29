/** Accounts exist only in builds with a Supabase project. The weather never depends on them. */
export function isAccountsEnabled(): boolean {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  );
}

/** The forum is a part of the accounts, tried out on the test site first (#314). */
export function isForumEnabled(): boolean {
  return isAccountsEnabled() && import.meta.env.VITE_FORUM_HIDDEN !== 'true';
}

/** Where supabase-js keeps the session in localStorage. */
export const SESSION_STORAGE_KEY = 'skyhood:session';

/** A session is stored: worth loading supabase-js for. Says nothing about whether it's still valid. */
export function hasStoredSession(): boolean {
  if (!isAccountsEnabled()) return false;
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY) !== null;
  } catch {
    // Storage blocked: supabase-js could not have kept a session either.
    return false;
  }
}

/**
 * Whether the header leads to the account. Hidden while accounts are tried out on the live site: then
 * only people who know the address, or have signed in there, see them.
 */
export function hasAccountEntry(): boolean {
  if (import.meta.env.VITE_ACCOUNTS_HIDDEN === 'true') return hasStoredSession();
  return isAccountsEnabled();
}

/** Sent on `window` once a sign-in has finished in this tab: the session is stored by then. */
export const SIGNED_IN_EVENT = 'skyhood:signed-in';
