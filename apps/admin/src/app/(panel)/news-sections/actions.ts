'use server';

import { changeAsAdmin, readField, readReason, type ChangeState } from '@/lib/adminChange';
import type { DecisionState } from '@/lib/decisionForm';
import { parseFeedForm, parsePostForm } from '@/lib/newsSectionForms';
import { parseSectionNames } from '@/lib/sectionTabs';

/** A new section, or new names for one that is there. */
export async function saveNewsSection(_state: ChangeState, form: FormData): Promise<ChangeState> {
  const names = parseSectionNames(form);
  if (!names) return { error: 'invalid_section_names' };
  return changeAsAdmin(supabase =>
    supabase.rpc('save_news_section', {
      name_en: names.en,
      name_uk: names.uk,
      name_ru: names.ru,
      section: readField(form, 'section') || null
    })
  );
}

export async function closeNewsSection(
  _state: DecisionState,
  form: FormData
): Promise<DecisionState> {
  const reason = readReason(form);
  if (typeof reason !== 'string') return reason;
  return changeAsAdmin(supabase =>
    supabase.rpc('close_news_section', {
      section: readField(form, 'section'),
      closed: form.get('closed') === 'true',
      reason
    })
  );
}

export async function savePost(_state: ChangeState, form: FormData): Promise<ChangeState> {
  const input = parsePostForm(form);
  if ('error' in input) return input;
  return changeAsAdmin(supabase => supabase.rpc('save_news_post', input));
}

export async function removePost(_state: DecisionState, form: FormData): Promise<DecisionState> {
  const reason = readReason(form);
  if (typeof reason !== 'string') return reason;
  return changeAsAdmin(supabase =>
    supabase.rpc('remove_news_post', { post: Number(form.get('post')), reason })
  );
}

export async function addFeed(_state: ChangeState, form: FormData): Promise<ChangeState> {
  const input = parseFeedForm(form);
  if ('error' in input) return input;
  return changeAsAdmin(supabase => supabase.rpc('add_news_feed', input));
}

export async function removeFeed(_state: DecisionState, form: FormData): Promise<DecisionState> {
  const reason = readReason(form);
  if (typeof reason !== 'string') return reason;
  return changeAsAdmin(supabase =>
    supabase.rpc('remove_news_feed', { feed: Number(form.get('feed')), reason })
  );
}
