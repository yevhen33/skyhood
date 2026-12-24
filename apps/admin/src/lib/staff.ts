import 'server-only';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { isActiveStaff } from './access';
import { createClient } from './supabase/server';

export interface StaffMember {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  role: 'moderator' | 'admin';
}

const SESSION_TIMEOUT_MS = 5000;

/** Refreshing a session repeats failed requests for up to 30 seconds: too long for a form. */
async function withDeadline<T>(check: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error('Checking the session took too long')),
      SESSION_TIMEOUT_MS
    );
  });
  try {
    return await Promise.race([check, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The signed-in staff member, checked in full (role, status, second factor) and not only in the
 * proxy: pages and actions that read data must not rely on the proxy alone. Throws when the role
 * can't be checked, which is not the same as having none.
 */
export async function getStaffMember(): Promise<StaffMember | null> {
  const supabase = await createClient();
  const { data, error } = await withDeadline(supabase.auth.getClaims());
  if (isAuthRetryableFetchError(error)) {
    throw new Error(`Checking the session failed: ${error.message}`);
  }
  const claims = data?.claims;
  if (!claims || claims.aal !== 'aal2') return null;

  const [access, profile] = await Promise.all([
    supabase
      .from('user_access')
      .select('role, status, suspended_until')
      .eq('user_id', claims.sub)
      .maybeSingle(),
    supabase
      .from('profiles')
      .select('display_name, username, avatar')
      .eq('id', claims.sub)
      .maybeSingle()
  ]);
  // The database refused the token: the proxy sends such a visitor to sign in.
  if (access.status === 401) return null;
  if (access.error) throw new Error(`Checking the role failed: ${access.error.code}`);
  const role = access.data?.role;
  if (!access.data || !isActiveStaff(access.data) || (role !== 'moderator' && role !== 'admin')) {
    return null;
  }
  return {
    id: claims.sub,
    name: profile.data?.display_name ?? profile.data?.username ?? '',
    username: profile.data?.username ?? null,
    avatar: profile.data?.avatar ?? null,
    role
  };
}

/** For actions: a failure is an answer in the form, so that what was typed there stays. */
export async function checkStaff(): Promise<
  { staff: StaffMember } | { error: 'not_staff' | 'failed' }
> {
  try {
    const staff = await getStaffMember();
    return staff ? { staff } : { error: 'not_staff' };
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return { error: 'failed' };
  }
}
