import { LANGUAGES, type Language } from '@/i18n/language';

/** As the database checks them (private.check_newsletter_texts). */
export const MAX_SUBJECT_LENGTH = 150;
export const MAX_BODY_LENGTH = 5000;

export const NEWSLETTER_INTENTS = ['save', 'test', 'start'] as const;
export type NewsletterIntent = (typeof NEWSLETTER_INTENTS)[number];

export type NewsletterTexts = Record<Language, { subject: string; body: string }>;

export const isNewsletterIntent = (value: unknown): value is NewsletterIntent =>
  (NEWSLETTER_INTENTS as readonly unknown[]).includes(value);

/** The fields `subject-en`, `body-en` and so on, or null when one is empty or too long. */
export function parseNewsletterForm(form: FormData): NewsletterTexts | null {
  const read = (name: string): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  const textOf = (language: Language) => ({
    subject: read(`subject-${language}`),
    // A form sends line breaks as CRLF.
    body: read(`body-${language}`).replaceAll('\r\n', '\n')
  });
  const texts: NewsletterTexts = { en: textOf('en'), uk: textOf('uk'), ru: textOf('ru') };
  const isValid = LANGUAGES.every(language => {
    const { subject, body } = texts[language];
    return (
      subject.length > 0 &&
      subject.length <= MAX_SUBJECT_LENGTH &&
      body.length > 0 &&
      body.length <= MAX_BODY_LENGTH
    );
  });
  return isValid ? texts : null;
}
