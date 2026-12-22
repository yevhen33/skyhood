'use server';

import { revalidatePath } from 'next/cache';
import type { DecisionState } from '@/lib/decisionForm';
import { isInboxIntent } from '@/lib/inbox';
import { toActionError } from '@/lib/reportQueue';
import { getStaffMember } from '@/lib/staff';
import { createClient } from '@/lib/supabase/server';

const STATUS_OF = { read: 'read', unread: 'new', archive: 'archived', restore: 'read' } as const;

/** One change to a message. The database lets only admins with 2FA do it. */
export async function actOnMessage(_state: DecisionState, form: FormData): Promise<DecisionState> {
  const message = Number(form.get('message'));
  const intent = form.get('intent');
  if (!Number.isSafeInteger(message) || message <= 0) return { error: 'message_not_found' };
  if (!isInboxIntent(intent)) return { error: 'failed' };
  const staff = await getStaffMember();
  if (!staff) return { error: 'not_staff' };
  if (staff.role !== 'admin') return { error: 'not_allowed' };

  const supabase = await createClient();
  const { error } =
    intent === 'delete'
      ? await supabase.rpc('delete_contact_message', { message })
      : intent === 'keep' || intent === 'unkeep'
        ? await supabase.rpc('keep_contact_message', { message, keep: intent === 'keep' })
        : await supabase.rpc('set_contact_message_status', { message, status: STATUS_OF[intent] });
  if (error) return { error: toActionError(error.message) };
  revalidatePath('/', 'layout');
  return {};
}
