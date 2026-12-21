import 'server-only';
import { createClient } from './supabase/server';

export interface StaffMember {
  name: string;
  username: string | null;
  avatar: string | null;
  role: 'moderator' | 'admin';
}

/** The signed-in staff member for the sidebar. The proxy has already let only staff through. */
export async function getStaffMember(): Promise<StaffMember | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims.sub;
  if (!id) return null;

  const [access, profile] = await Promise.all([
    supabase.from('user_access').select('role').eq('user_id', id).maybeSingle(),
    supabase.from('profiles').select('display_name, username, avatar').eq('id', id).maybeSingle()
  ]);
  const role = access.data?.role;
  if (role !== 'moderator' && role !== 'admin') return null;
  return {
    name: profile.data?.display_name ?? profile.data?.username ?? '',
    username: profile.data?.username ?? null,
    avatar: profile.data?.avatar ?? null,
    role
  };
}
