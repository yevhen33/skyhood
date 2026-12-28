'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { DecisionState } from '@/lib/decisionForm';
import { MAX_DECISION_REASON_LENGTH, toActionError } from '@/lib/reportQueue';
import { checkStaff } from '@/lib/staff';
import { createClient } from '@/lib/supabase/server';

const NEWS_ACTIONS = ['pin', 'hide', 'clear'] as const;
type NewsAction = (typeof NEWS_ACTIONS)[number];
const isNewsAction = (value: unknown): value is NewsAction =>
  (NEWS_ACTIONS as readonly unknown[]).includes(value);

/** Hide, pin or clear a decision about an event, with a reason; the database checks and logs it. */
export async function actOnNews(_state: DecisionState, form: FormData): Promise<DecisionState> {
  const event = form.get('event');
  const title = form.get('title');
  const action = form.get('action');
  const reasonValue = form.get('reason');
  const reason = typeof reasonValue === 'string' ? reasonValue.trim() : '';
  if (typeof event !== 'string' || typeof title !== 'string') return { error: 'invalid_event' };
  if (!isNewsAction(action)) return { error: 'failed' };
  if (!reason) return { error: 'reason_required' };
  if (reason.length > MAX_DECISION_REASON_LENGTH) return { error: 'reason_too_long' };
  const check = await checkStaff();
  if ('error' in check) return check;

  const supabase = await createClient();
  const { error } =
    action === 'clear'
      ? await supabase.rpc('clear_news_decision', { event_id: event, reason })
      : await supabase.rpc(action === 'pin' ? 'pin_news_event' : 'hide_news_event', {
          event_id: event,
          title,
          reason
        });
  if (error) return { error: toActionError(error.message) };
  revalidatePath('/', 'layout');
  redirect('/news');
}
