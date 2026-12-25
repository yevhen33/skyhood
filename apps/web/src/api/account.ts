import {
  accessRowSchema,
  profileRowSchema,
  type AccessRow,
  type ProfileFormValues,
  type ProfileRow
} from '../lib/profileSchema';
import type { Language } from '../i18n/languages';
import { SIGNED_IN_EVENT } from '../lib/accounts';
import { useLanguageStore } from '../store/languageStore';
import { HttpError } from './http';
import { getSupabase } from './supabase';

export const ACCOUNT_PATH = '/account';
export const ACCOUNT_API_URL = '/api/account';
const DELETE_TIMEOUT_MS = 20_000;

const UNIQUE_VIOLATION = '23505';
const CHECK_VIOLATION = '23514';
const PROFILE_COLUMNS = 'username, display_name, avatar, visibility';

export type AccountErrorCode =
  'usernameTaken' | 'usernameReserved' | 'nameReserved' | 'notActive' | 'reported' | 'failed';

/** An HttpError, so that React Query retries it like the other APIs; only `failed` is reported. */
export class AccountError extends HttpError {
  readonly code: AccountErrorCode;

  constructor(status: number, code: AccountErrorCode, message: string) {
    super(status, message);
    this.name = 'AccountError';
    this.code = code;
  }
}

export interface SignedIn {
  signedIn: true;
  id: string;
  email: string;
  profile: ProfileRow;
  access: AccessRow;
}

export interface SignedOut {
  signedIn: false;
  /** The person came back from Google without being signed in. */
  signInFailed: boolean;
}

export type Account = SignedIn | SignedOut;

const CALLBACK_PARAMS = ['code', 'error', 'error_code', 'error_description'];

/** A reload must not repeat the answer from Google, and nobody should copy it with the address. */
function clearCallback(): void {
  const url = new URL(window.location.href);
  if (!CALLBACK_PARAMS.some(param => url.searchParams.has(param))) return;
  for (const param of CALLBACK_PARAMS) url.searchParams.delete(param);
  url.hash = '';
  window.history.replaceState(window.history.state, '', url);
}

/**
 * Asks for the welcome email after a sign-in. The server knows whether it's the first one, and
 * reports its own failures: the person can do nothing about them, and nothing waits for this.
 */
function requestWelcome(accessToken: string): void {
  const { language } = useLanguageStore.getState();
  fetch(`${ACCOUNT_API_URL}?language=${language}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    keepalive: true
  }).catch(() => {
    // Offline or blocked: the account works without the email.
  });
}

export async function loadAccount(): Promise<Account> {
  const callback = new URLSearchParams(window.location.search);
  const isFailedCallback = callback.has('error');
  const isBackFromGoogle = callback.has('code');
  const supabase = await getSupabase();
  // Finishes a sign-in when the address has a code from Google.
  const { error: initError } = await supabase.auth.initialize();
  clearCallback();

  const { data, error } = await supabase.auth.getSession();
  // Only a lost connection is worth a retry. A refresh token that expired or was revoked (signed
  // out everywhere, account deleted elsewhere) has already been cleared: that's just signed out.
  if (error?.name === 'AuthRetryableFetchError') {
    throw new AccountError(0, 'failed', error.message);
  }
  if (!data.session) {
    return { signedIn: false, signInFailed: isFailedCallback || initError !== null };
  }

  // Pages that wait for a session, such as the online status, can start now.
  window.dispatchEvent(new Event(SIGNED_IN_EVENT));
  const { id, email } = data.session.user;
  const [profile, access] = await Promise.all([
    supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', id).maybeSingle(),
    supabase.from('user_access').select('status, suspended_until').eq('user_id', id).maybeSingle()
  ]);
  const failed = [profile, access].find(result => result.error);
  if (failed) throw new AccountError(failed.status, 'failed', 'The account did not load');
  if (!profile.data || !access.data) {
    // Deleted on another device: this session is all that's left of it.
    await supabase.auth.signOut({ scope: 'local' });
    return { signedIn: false, signInFailed: false };
  }

  if (isBackFromGoogle) requestWelcome(data.session.access_token);
  return {
    signedIn: true,
    id,
    email: email ?? '',
    profile: profileRowSchema.parse(profile.data),
    access: accessRowSchema.parse(access.data)
  };
}

/** Leaves the app for Google, which returns to `path`: an account page, with its query. */
export async function signInWithGoogle(path = ACCOUNT_PATH): Promise<void> {
  // Supabase only returns to addresses it allows, and these are the account pages.
  const returnPath = path.startsWith(`${ACCOUNT_PATH}/`) ? path : ACCOUNT_PATH;
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}${returnPath}` }
  });
  if (error) throw new AccountError(error.status ?? 0, 'failed', error.message);
}

/** On this device only. */
export async function signOut(): Promise<void> {
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw new AccountError(error.status ?? 0, 'failed', error.message);
}

function profileErrorCode({ code, message }: { code: string; message: string }): AccountErrorCode {
  if (code === UNIQUE_VIOLATION) return 'usernameTaken';
  if (code === CHECK_VIOLATION) {
    // The message names the check from supabase/migrations.
    if (message.includes('profiles_username_not_reserved')) return 'usernameReserved';
    if (message.includes('profiles_display_name_not_reserved')) return 'nameReserved';
  }
  return 'failed';
}

export async function updateProfile(id: string, values: ProfileFormValues): Promise<ProfileRow> {
  const supabase = await getSupabase();
  const { data, error, status } = await supabase
    .from('profiles')
    .update({
      username: values.username,
      display_name: values.displayName,
      visibility: values.visibility
    })
    .eq('id', id)
    .select(PROFILE_COLUMNS)
    .maybeSingle();
  if (error) {
    throw new AccountError(status, profileErrorCode(error), 'The profile was not saved');
  }
  // RLS answers a suspended or banned user with "no such row" instead of an error.
  if (!data) throw new AccountError(403, 'notActive', 'The account is not active');
  return profileRowSchema.parse(data);
}

/** `avatar` comes from formatAvatar(); null goes back to initials. The database checks the value. */
export async function updateAvatar(id: string, avatar: string | null): Promise<ProfileRow> {
  const supabase = await getSupabase();
  const { data, error, status } = await supabase
    .from('profiles')
    .update({ avatar })
    .eq('id', id)
    .select(PROFILE_COLUMNS)
    .maybeSingle();
  if (error) throw new AccountError(status, 'failed', 'The avatar was not saved');
  if (!data) throw new AccountError(403, 'notActive', 'The account is not active');
  return profileRowSchema.parse(data);
}

/** `language` is for the email that confirms it. */
export async function deleteAccount(language: Language): Promise<void> {
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getSession();
  const response = await fetch(`${ACCOUNT_API_URL}?language=${language}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` },
    signal: AbortSignal.timeout(DELETE_TIMEOUT_MS)
  });
  // 204 and nothing else: a captive portal can answer 200 with its own page.
  if (response.status !== 204) {
    const reason = await response.json().then(
      (body: unknown) =>
        typeof body === 'object' && body !== null && 'error' in body ? body.error : undefined,
      () => undefined
    );
    const code =
      reason === 'restricted' ? 'notActive' : reason === 'reported' ? 'reported' : 'failed';
    throw new AccountError(response.status, code, 'The account was not deleted');
  }
  await supabase.auth.signOut({ scope: 'local' });
}

/**
 * Calls back with null when the session ends by itself or in another tab, and with the user's id
 * after a sign-in, also one in another tab. Returns the unsubscriber.
 */
export function onUserChange(callback: (id: string | null) => void): () => void {
  let isStopped = false;
  let unsubscribe: (() => void) | undefined;
  getSupabase()
    .then(supabase => {
      if (isStopped) return;
      const { data } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') callback(null);
        // Also sent whenever the tab is looked at again, for the same user.
        if (event === 'SIGNED_IN' && session) callback(session.user.id);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    })
    .catch(() => {
      // Not loaded, so nobody is signed in here; loadAccount() reports the same failure.
    });
  return () => {
    isStopped = true;
    unsubscribe?.();
  };
}
