'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { DecisionState } from '@/lib/decisionForm';
import { isPersonAction, isRole } from '@/lib/personRules';
import { MAX_DECISION_REASON_LENGTH, toActionError } from '@/lib/reportQueue';
import { checkStaff } from '@/lib/staff';
import { createClient } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One action on an account, always with a reason for the log. The panel shows only allowed
 * buttons; the database checks the role, rank, status and 2FA again and writes the log.
 */
export async function actOnPerson(_state: DecisionState, form: FormData): Promise<DecisionState> {
  const person = form.get('person');
  const action = form.get('action');
  const reasonValue = form.get('reason');
  const reason = typeof reasonValue === 'string' ? reasonValue.trim() : '';
  if (typeof person !== 'string' || !UUID.test(person)) return { error: 'person_not_found' };
  if (!isPersonAction(action)) return { error: 'failed' };
  if (!reason) return { error: 'reason_required' };
  if (reason.length > MAX_DECISION_REASON_LENGTH) return { error: 'reason_too_long' };
  const check = await checkStaff();
  if ('error' in check) return check;

  const supabase = await createClient();
  let result;
  switch (action) {
    case 'lift':
      result = await supabase.rpc('lift_restriction', { person, reason });
      break;
    case 'hide_name':
      result = await supabase.rpc('hide_name', { person, reason });
      break;
    case 'ban':
      result = await supabase.rpc('ban_person', { person, reason });
      break;
    case 'set_role': {
      const role = form.get('role');
      if (!isRole(role)) return { error: 'invalid_role' };
      result = await supabase.rpc('set_role', { person, new_role: role, reason });
      break;
    }
    case 'delete':
      result = await supabase.rpc('delete_person', { person, reason });
      break;
  }
  if (result.error) return { error: toActionError(result.error.message) };
  revalidatePath('/', 'layout');
  redirect(action === 'delete' ? '/users' : `/users/${person}`);
}
