import type { Language } from '../i18n/languages';
import { HttpError } from './http';
import { getSupabase } from './supabase';

const UNIQUE_VIOLATION = '23505';

export class NewsletterError extends HttpError {
  constructor(status: number, message: string) {
    super(status, message);
    this.name = 'NewsletterError';
  }
}

/** Whether the person has agreed to get news by email. */
export async function loadNewsletterConsent(me: string): Promise<boolean> {
  const supabase = await getSupabase();
  const { data, error, status } = await supabase
    .from('newsletter_consents')
    .select('user_id')
    .eq('user_id', me)
    .maybeSingle();
  if (error) throw new NewsletterError(status, 'The consent to news did not load');
  return data !== null;
}

/** The database adds whose consent it is and the date. Withdrawing deletes it. */
export async function saveNewsletterConsent(
  me: string,
  isAgreed: boolean,
  language: Language
): Promise<void> {
  const supabase = await getSupabase();
  const consents = supabase.from('newsletter_consents');
  const { error, status } = isAgreed
    ? await consents.insert({ language })
    : await consents.delete().eq('user_id', me);
  // Already given on another device.
  if (error && error.code !== UNIQUE_VIOLATION) {
    throw new NewsletterError(status, 'The consent to news was not saved');
  }
}
