'use server';

import { revalidatePath } from 'next/cache';
import type { DecisionState } from '@/lib/decisionForm';
import { MAX_DECISION_REASON_LENGTH, toActionError, type ActionError } from '@/lib/reportQueue';
import { parseSectionNames } from '@/lib/sectionTabs';
import { checkStaff } from '@/lib/staff';
import { createClient } from '@/lib/supabase/server';

export interface SectionState extends DecisionState {
  /** The change is made: the form can close. */
  done?: boolean;
}

type Client = Awaited<ReturnType<typeof createClient>>;

/** One change, by an admin. The database checks it again and writes the log. */
async function change(
  run: (supabase: Client) => PromiseLike<{ error: { message: string } | null }>
): Promise<SectionState> {
  const check = await checkStaff();
  if ('error' in check) return check;
  if (check.staff.role !== 'admin') return { error: 'not_allowed' };
  const { error } = await run(await createClient());
  if (error) return { error: toActionError(error.message) };
  revalidatePath('/', 'layout');
  return { done: true };
}

function readReason(form: FormData, name: string): string | { error: ActionError } {
  const value = form.get(name);
  const reason = typeof value === 'string' ? value.trim() : '';
  if (!reason) return { error: 'reason_required' };
  return reason.length > MAX_DECISION_REASON_LENGTH ? { error: 'reason_too_long' } : reason;
}

/** Answers a suggestion: opens the section under the names in the form, or declines it. */
export async function answerSuggestion(
  _state: SectionState,
  form: FormData
): Promise<SectionState> {
  const suggestion = Number(form.get('suggestion'));
  if (!Number.isSafeInteger(suggestion) || suggestion <= 0)
    return { error: 'suggestion_not_found' };
  if (form.get('intent') === 'decline') {
    const answer = readReason(form, 'answer');
    if (typeof answer !== 'string') return answer;
    return change(supabase => supabase.rpc('decline_forum_section', { suggestion, answer }));
  }
  const names = parseSectionNames(form);
  if (!names) return { error: 'invalid_section_names' };
  return change(supabase =>
    supabase.rpc('open_forum_section', {
      name_en: names.en,
      name_uk: names.uk,
      name_ru: names.ru,
      suggestion
    })
  );
}

/** A section of the admin's own, or new names for one that is there. */
export async function saveSection(_state: SectionState, form: FormData): Promise<SectionState> {
  const section = form.get('section');
  const names = parseSectionNames(form);
  if (!names) return { error: 'invalid_section_names' };
  const values = { name_en: names.en, name_uk: names.uk, name_ru: names.ru };
  return change(supabase =>
    typeof section === 'string' && section
      ? supabase.rpc('rename_forum_section', { section, ...values })
      : supabase.rpc('open_forum_section', values)
  );
}

export async function closeSection(_state: DecisionState, form: FormData): Promise<DecisionState> {
  const section = form.get('section');
  if (typeof section !== 'string') return { error: 'section_not_found' };
  const reason = readReason(form, 'reason');
  if (typeof reason !== 'string') return reason;
  return change(supabase =>
    supabase.rpc('close_forum_section', { section, closed: form.get('closed') === 'true', reason })
  );
}
