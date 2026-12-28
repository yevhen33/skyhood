import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { CARD, classNames } from '@skyhood/ui';
import { NewsletterForm } from '@/components/newsletter/NewsletterForm';
import { getLanguage, getMessages } from '@/i18n';
import { loadNewsletters, type Newsletters } from '@/lib/newsletters';
import { getStaffMember } from '@/lib/staff';
import { formatDateTime } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.newsletter };
}

export default async function NewsletterPage(): Promise<ReactElement> {
  const [messages, language, staff] = await Promise.all([
    getMessages(),
    getLanguage(),
    getStaffMember()
  ]);
  const text = messages.newsletter;
  const header = (
    <header className="grid gap-2">
      <h1 className="text-2xl">{messages.nav.newsletter}</h1>
      <p className="text-text-secondary">{text.lead}</p>
    </header>
  );
  if (staff?.role !== 'admin') {
    return (
      <div className="grid max-w-4xl gap-6">
        {header}
        <p>{text.adminsOnly}</p>
      </div>
    );
  }

  let newsletters: Newsletters | null;
  try {
    newsletters = await loadNewsletters();
  } catch (error) {
    console.error('Loading newsletters failed', error instanceof Error ? error.message : error);
    newsletters = null;
  }
  if (newsletters === null) {
    return (
      <div className="grid max-w-4xl gap-6">
        {header}
        <p role="alert" className="text-danger">
          {text.loadFailed}
        </p>
      </div>
    );
  }

  const { draft, sent, subscribers } = newsletters;
  return (
    <div className="grid max-w-4xl gap-6">
      {header}
      <p>{text.subscribers(subscribers)}</p>
      {/* Once one is sent, it's in the list below and the form starts empty. */}
      <NewsletterForm
        key={sent[0]?.id ?? 'first'}
        draft={draft}
        text={{
          ...text.form,
          startEffect: text.startEffect(subscribers),
          cancel: messages.users.cancel,
          errors: messages.actionErrors
        }}
      />
      {sent.length > 0 && (
        <section aria-labelledby="sent-title" className="grid gap-4">
          <h2 id="sent-title" className="text-lg font-medium">
            {text.sentTitle}
          </h2>
          <ul className="grid gap-4">
            {sent.map(item => (
              <li key={item.id} className={classNames(CARD, 'grid gap-2 p-5 md:px-6')}>
                <h3 className="font-medium wrap-anywhere">{item.texts[language].subject}</h3>
                <p className="text-sm text-text-secondary">
                  <time dateTime={item.startedAt}>{formatDateTime(item.startedAt, language)}</time>
                  {' · '}
                  {text.progress(item.sent, item.recipients)}
                </p>
                <p className="whitespace-pre-line wrap-anywhere">{item.texts[language].body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
