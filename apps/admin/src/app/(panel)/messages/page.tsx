import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactElement } from 'react';
import { buttonClassName, CARD, classNames, FOCUS_RING, TEXT_LINK } from '@skyhood/ui';
import { MessageActions, type MessageActionsText } from '@/components/messages/MessageActions';
import { getLanguage, getMessages } from '@/i18n';
import { countNewMessages, loadMessages, type MessagePage } from '@/lib/contactMessages';
import { deletionDate, INBOX_TABS, intentsFor, isInboxTab, isRating } from '@/lib/inbox';
import { parseBefore } from '@/lib/paging';
import { getStaffMember } from '@/lib/staff';
import { formatDate, formatDateTime } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.messages };
}

interface MessagesPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const chip = (label: string) => (
  <span className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-text-secondary">
    {label}
  </span>
);

export default async function MessagesPage({
  searchParams
}: MessagesPageProps): Promise<ReactElement> {
  const [params, messages, language, staff] = await Promise.all([
    searchParams,
    getMessages(),
    getLanguage(),
    getStaffMember()
  ]);
  const text = messages.inbox;
  const header = (
    <header className="grid gap-2">
      <h1 className="text-2xl">{messages.nav.messages}</h1>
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

  const tab = isInboxTab(params.tab) ? params.tab : 'new';
  const before = parseBefore(params.before);
  let page: MessagePage | null;
  let newCount: number | null = 0;
  try {
    [page, newCount] = await Promise.all([loadMessages(tab, before), countNewMessages()]);
  } catch (error) {
    console.error('Loading messages failed', error instanceof Error ? error.message : error);
    page = null;
  }

  // The last message of an older page was moved or deleted: "no new messages" would be wrong here.
  if (before !== null && page?.messages.length === 0) redirect(`/messages?tab=${tab}`);

  const actionsText = (name: string): MessageActionsText => ({
    intents: text.intents,
    deleteTitle: text.deleteTitle(name),
    deleteEffect: text.deleteEffect,
    cancel: messages.users.cancel,
    errors: messages.actionErrors
  });

  return (
    <div className="grid max-w-4xl gap-6">
      {header}
      <nav aria-label={text.tabsLabel}>
        <ul className="flex flex-wrap gap-2">
          {INBOX_TABS.map(value => (
            <li key={value}>
              <Link
                href={`/messages?tab=${value}`}
                aria-current={value === tab ? 'page' : undefined}
                className={classNames(
                  'flex min-h-11 items-center gap-2 rounded-full border border-border-strong px-4 text-sm font-medium transition-colors hover:bg-sunken aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-on-primary',
                  FOCUS_RING
                )}>
                {text.tabs[value]}
                {value === 'new' && newCount !== null && newCount > 0 && (
                  <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs text-on-primary">
                    <span aria-hidden="true">{newCount}</span>
                    <span className="sr-only">{text.newCount(newCount)}</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {page === null ? (
        <p role="alert" className="text-danger">
          {text.loadFailed}
        </p>
      ) : page.messages.length === 0 ? (
        <p className="text-text-secondary">{text.empty[tab]}</p>
      ) : (
        <ul className="grid gap-4">
          {page.messages.map(message => (
            <li key={message.id}>
              <article
                aria-labelledby={`message-${message.id}`}
                className={classNames(CARD, 'grid gap-3 p-5 md:px-6')}>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id={`message-${message.id}`} className="text-base font-medium wrap-anywhere">
                    {message.name}
                  </h2>
                  {chip(text.kinds[message.kind])}
                  {isRating(message.rating) && chip(text.ratings[message.rating])}
                  {message.kept && chip(text.kept)}
                </div>
                <p className="text-sm text-text-secondary wrap-anywhere">
                  {message.email && (
                    <>
                      <a href={`mailto:${message.email}`} className={TEXT_LINK}>
                        {message.email}
                      </a>
                      {' · '}
                    </>
                  )}
                  <time dateTime={message.createdAt}>
                    {formatDateTime(message.createdAt, language)}
                  </time>
                </p>
                <p
                  className={classNames(
                    'whitespace-pre-line wrap-anywhere',
                    !message.body && 'text-text-secondary'
                  )}>
                  {message.body ?? text.noText}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-text-secondary">
                    {message.kept
                      ? text.keptUntilDeleted
                      : text.deletedOn(
                          formatDate(deletionDate(message.createdAt).toISOString(), language)
                        )}
                  </p>
                  <div className="flex flex-wrap items-start gap-2">
                    {message.email && (
                      <a
                        href={`mailto:${message.email}`}
                        className={classNames(
                          TEXT_LINK,
                          'inline-flex min-h-11 items-center px-3 text-sm'
                        )}>
                        {text.reply}
                      </a>
                    )}
                    <MessageActions
                      message={message.id}
                      intents={intentsFor(message.status, message.kept)}
                      text={actionsText(message.name)}
                    />
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}

      {(before !== null || (page && page.nextBefore !== null)) && (
        <nav aria-label={text.pagesLabel} className="flex flex-wrap gap-3">
          {before !== null && (
            <Link href={`/messages?tab=${tab}`} className={buttonClassName('secondary')}>
              {messages.log.newest}
            </Link>
          )}
          {page && page.nextBefore !== null && (
            <Link
              href={`/messages?tab=${tab}&before=${page.nextBefore}`}
              className={buttonClassName('secondary')}>
              {messages.log.older}
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
