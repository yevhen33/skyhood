import type { PageMessages } from '../i18n/messages/en.pages.js';

type Faq = PageMessages['about']['faq'];

/** The questions of the About page. The answers say only what is true for this build. */
export function faqItems({ items }: Faq, hasAccounts: boolean) {
  return items.map(({ id, question, answer, withAccounts }) => ({
    id,
    question,
    answer: hasAccounts && withAccounts ? `${answer} ${withAccounts}` : answer
  }));
}
