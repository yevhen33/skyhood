'use server';

import { revalidatePath } from 'next/cache';
import { isNewsletterIntent, parseNewsletterForm, type NewsletterIntent } from '@/lib/newsletter';
import { toActionError, type ActionError } from '@/lib/reportQueue';
import { checkStaff } from '@/lib/staff';
import { createClient } from '@/lib/supabase/server';

export interface NewsletterState {
  error?: ActionError;
  done?: NewsletterIntent;
}

const FUNCTION_OF = {
  save: 'save_newsletter',
  test: 'test_newsletter',
  start: 'start_newsletter'
} as const;

/** Saves the draft, sends it to the admin as a test, or starts it. The database lets only admins. */
export async function actOnNewsletter(
  _state: NewsletterState,
  form: FormData
): Promise<NewsletterState> {
  const intent = form.get('intent');
  if (!isNewsletterIntent(intent)) return { error: 'failed' };
  const texts = parseNewsletterForm(form);
  if (!texts) return { error: 'invalid_newsletter' };
  const check = await checkStaff();
  if ('error' in check) return check;
  if (check.staff.role !== 'admin') return { error: 'not_allowed' };

  const supabase = await createClient();
  const { error } = await supabase.rpc(FUNCTION_OF[intent], { texts });
  if (error) return { error: toActionError(error.message) };
  revalidatePath('/newsletter');
  return { done: intent };
}
