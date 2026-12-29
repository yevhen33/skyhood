'use server';

import { changeAsAdmin, readReason, type ChangeState } from '@/lib/adminChange';
import type { DecisionState } from '@/lib/decisionForm';
import { parseSectionNames } from '@/lib/sectionTabs';

/** Answers a suggestion: opens the section under the names in the form, or declines it. */
export async function answerSuggestion(_state: ChangeState, form: FormData): Promise<ChangeState> {
  const suggestion = Number(form.get('suggestion'));
  if (!Number.isSafeInteger(suggestion) || suggestion <= 0)
    return { error: 'suggestion_not_found' };
  if (form.get('intent') === 'decline') {
    const answer = readReason(form, 'answer');
    if (typeof answer !== 'string') return answer;
    return changeAsAdmin(supabase => supabase.rpc('decline_forum_section', { suggestion, answer }));
  }
  const names = parseSectionNames(form);
  if (!names) return { error: 'invalid_section_names' };
  return changeAsAdmin(supabase =>
    supabase.rpc('open_forum_section', {
      name_en: names.en,
      name_uk: names.uk,
      name_ru: names.ru,
      suggestion
    })
  );
}

/** A section of the admin's own, or new names for one that is there. */
export async function saveSection(_state: ChangeState, form: FormData): Promise<ChangeState> {
  const section = form.get('section');
  const names = parseSectionNames(form);
  if (!names) return { error: 'invalid_section_names' };
  const values = { name_en: names.en, name_uk: names.uk, name_ru: names.ru };
  return changeAsAdmin(supabase =>
    typeof section === 'string' && section
      ? supabase.rpc('rename_forum_section', { section, ...values })
      : supabase.rpc('open_forum_section', values)
  );
}

export async function closeSection(_state: DecisionState, form: FormData): Promise<DecisionState> {
  const section = form.get('section');
  if (typeof section !== 'string') return { error: 'section_not_found' };
  const reason = readReason(form);
  if (typeof reason !== 'string') return reason;
  return changeAsAdmin(supabase =>
    supabase.rpc('close_forum_section', { section, closed: form.get('closed') === 'true', reason })
  );
}
