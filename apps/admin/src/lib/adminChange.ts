import 'server-only';
import { revalidatePath } from 'next/cache';
import type { DecisionState } from './decisionForm';
import { MAX_DECISION_REASON_LENGTH, toActionError, type ActionError } from './reportQueue';
import { checkStaff } from './staff';
import { createClient } from './supabase/server';

export interface ChangeState extends DecisionState {
  /** The change is made: the form can close. */
  done?: boolean;
}

type Client = Awaited<ReturnType<typeof createClient>>;

/** One change, by an admin. The database checks it again and writes the log. */
export async function changeAsAdmin(
  run: (supabase: Client) => PromiseLike<{ error: { message: string } | null }>
): Promise<ChangeState> {
  const check = await checkStaff();
  if ('error' in check) return check;
  if (check.staff.role !== 'admin') return { error: 'not_allowed' };
  const { error } = await run(await createClient());
  if (error) return { error: toActionError(error.message) };
  revalidatePath('/', 'layout');
  return { done: true };
}

/** The field as it was typed, without the space around it; '' when it is missing. */
export function readField(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

export function readReason(form: FormData, name = 'reason'): string | { error: ActionError } {
  const reason = readField(form, name);
  if (!reason) return { error: 'reason_required' };
  return reason.length > MAX_DECISION_REASON_LENGTH ? { error: 'reason_too_long' } : reason;
}
