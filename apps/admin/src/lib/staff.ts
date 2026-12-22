import 'server-only';
import { isActiveStaff } from './access';
import { createClient } from './supabase/server';

export interface StaffMember {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  role: 'moderator' | 'admin';
}

/**
 * The signed-in staff member, checked in full (role, status, second factor) and not only in the
 * proxy: pages and actions that read data must not rely on the proxy alone.
 */
export async function getStaffMember(): Promise<StaffMember | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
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
