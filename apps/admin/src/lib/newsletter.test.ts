import { describe, expect, it } from 'vitest';
import { MAX_SUBJECT_LENGTH, parseNewsletterForm } from './newsletter';

function form(changes: Record<string, string> = {}): FormData {
  const data = new FormData();
  for (const language of ['en', 'uk', 'ru']) {
    data.set(`subject-${language}`, ` Subject ${language} `);
    data.set(`body-${language}`, `One\r\n\r\nTwo ${language}`);
  }
  for (const [name, value] of Object.entries(changes)) data.set(name, value);
  return data;
}

describe('the newsletter form', () => {
  it('reads every language', () => {
    expect(parseNewsletterForm(form())).toMatchObject({
      en: { subject: 'Subject en', body: 'One\n\nTwo en' },
      uk: { subject: 'Subject uk' },
      ru: { body: 'One\n\nTwo ru' }
    });
  });

  it.each([
    ['an empty subject', { 'subject-uk': '  ' }],
    ['an empty text', { 'body-ru': '' }],
    ['a long subject', { 'subject-en': 'x'.repeat(MAX_SUBJECT_LENGTH + 1) }]
  ])('refuses %s', (_name, changes) => {
    expect(parseNewsletterForm(form(changes))).toBeNull();
  });
});
