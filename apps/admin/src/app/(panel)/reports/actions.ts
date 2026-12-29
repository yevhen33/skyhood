'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { parseDecisionForm, parseShowForm, type DecisionState } from '@/lib/decisionForm';
import { toActionError } from '@/lib/reportQueue';
import { checkStaff } from '@/lib/staff';
import { createClient } from '@/lib/supabase/server';

/** Also for an argument that the function doesn't have. */
const UNKNOWN_FUNCTION = 'PGRST202';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The decision form: "Take" marks the open reports about a person as yours, "Apply" closes them
 * with one decision. The database checks rank, status and 2FA again, and writes the log.
 */
export async function actOnReports(_state: DecisionState, form: FormData): Promise<DecisionState> {
  const person = form.get('person');
  if (typeof person !== 'string' || !UUID.test(person)) return { error: 'person_not_found' };
  // Spares the database requests from sessions without access; it checks everything itself too.
  const check = await checkStaff();
  if ('error' in check) return check;
  const supabase = await createClient();

  const intent = form.get('intent');
  if (intent === 'take' || intent === 'take_over') {
    const { error } = await supabase.rpc('take_reports', {
      person,
      take_over: intent === 'take_over'
    });
    if (error) return { error: toActionError(error.message) };
    revalidatePath('/', 'layout');
    redirect(`/reports?tab=in_progress&person=${person}`);
  }

  const parsed = parseDecisionForm(form);
  if ('error' in parsed) return parsed;
  const { decision, reason, days, reports } = parsed;
  const closing = { person, decision, reason, days };
  let { error } = await (decision === 'hide_content'
    ? supabase.rpc('hide_reported_content', { person, shown: reports, reason })
    : supabase.rpc('close_reports', { ...closing, shown: reports }));
  // After a release the panel is there before the migration of the forum (#314) is run by hand.
  if (error?.code === UNKNOWN_FUNCTION && decision !== 'hide_content')
    ({ error } = await supabase.rpc('close_reports', closing));
  if (error) return { error: toActionError(error.message) };
  revalidatePath('/', 'layout');
  redirect('/reports?tab=closed');
}

export interface ShowContentState extends DecisionState {
  done?: boolean;
}

/** Shows a hidden conversation or reply again. The database checks the rank and writes the log. */
export async function showContent(
  _state: ShowContentState,
  form: FormData
): Promise<ShowContentState> {
  const parsed = parseShowForm(form);
  if ('error' in parsed) return parsed;
  const check = await checkStaff();
  if ('error' in check) return check;
  const supabase = await createClient();
  const { error } = await supabase.rpc('show_forum_content', {
    kind: parsed.kind,
    content: parsed.id,
    reason: parsed.reason
  });
  if (error) return { error: toActionError(error.message) };
  // Not the whole page: the form itself says that it worked.
  return { done: true };
}
