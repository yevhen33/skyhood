import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { CARD, classNames, TEXT_LINK } from '@skyhood/ui';
import { ReasonButton, type ReasonText } from '@/components/ReasonButton';
import { getLanguage, getMessages } from '@/i18n';
import { readWebUrl } from '@/lib/env';
import { loadDecisions, loadFeed, type NewsDecision } from '@/lib/news';
import { eventTitle, type FeedEvent, pinsOutsideFeed } from '@/lib/newsFeed';
import { formatDate, formatWhen } from '@/lib/time';
import { actOnNews } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.news };
}

const SECTION = classNames(CARD, 'grid content-start overflow-hidden');
const ROW =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border px-5 py-4 md:px-6';

export default async function NewsPage(): Promise<ReactElement> {
  const [messages, language] = await Promise.all([getMessages(), getLanguage()]);
  const text = messages.news;
  const configured = readWebUrl() !== null;

  const [feed, decisions] = await Promise.all([
    configured
      ? loadFeed().catch((error: unknown) => {
          console.error(
            'Loading the news feed failed',
            error instanceof Error ? error.message : error
          );
          return null;
        })
      : Promise.resolve(null),
    loadDecisions().catch((error: unknown) => {
      console.error(
        'Loading news decisions failed',
        error instanceof Error ? error.message : error
      );
      return null;
    })
  ]);

  const decided = new Map((decisions ?? []).map(decision => [decision.eventId, decision]));
  const hidden = (decisions ?? []).filter(decision => decision.decision === 'hidden');
  const oldPins = pinsOutsideFeed(decisions ?? [], feed ?? []);
  const reasonText: ReasonText = {
    reasonLabel: messages.reports.reasonLabel,
    reasonHint: messages.reports.reasonHint,
    cancel: messages.users.cancel,
    errors: messages.actionErrors
  };

  const button = (
    action: 'pin' | 'hide' | 'unpin' | 'unhide',
    event: string,
    title: string
  ): ReactElement => (
    <ReasonButton
      key={action}
      act={actOnNews}
      fields={{
        event,
        title,
        action: action === 'unpin' || action === 'unhide' ? 'clear' : action
      }}
      label={text.actions[action]}
      title={text.confirm[action](title)}
      effect={text.effects[action]}
      variant={action === 'hide' ? 'text' : 'secondary'}
      confirmVariant={action === 'hide' ? 'danger' : 'primary'}
      text={reasonText}
    />
  );

  const chip = (label: string) => (
    <span className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-text-secondary">
      {label}
    </span>
  );

  const eventRow = (event: FeedEvent) => {
    const title = eventTitle(event, text.types[event.type], language);
    const decision: NewsDecision | undefined = decided.get(event.id);
    return (
      <li key={event.id} className={ROW}>
        <div className="grid min-w-0 flex-1 basis-64 gap-1">
          <p className="flex flex-wrap items-center gap-2">
            <a
              href={event.url}
              target="_blank"
              rel="noreferrer"
              className={classNames(TEXT_LINK, 'font-medium wrap-anywhere')}>
              {title}
            </a>
            {decision?.decision === 'pinned' && chip(text.pinned)}
            {decision?.decision === 'hidden' && chip(text.hiddenSoon)}
            {event.isMajor && !decision && chip(text.major)}
          </p>
          <p className="text-sm text-text-secondary">
            {text.types[event.type]} · {formatDate(event.time, language)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {decision?.decision === 'pinned' && button('unpin', event.id, decision.title)}
          {decision?.decision === 'hidden' && button('unhide', event.id, decision.title)}
          {!decision && [button('pin', event.id, title), button('hide', event.id, title)]}
        </div>
      </li>
    );
  };

  const decisionRow = (decision: NewsDecision, undo: 'unpin' | 'unhide') => (
    <li key={decision.eventId} className={ROW}>
      <div className="grid min-w-0 flex-1 basis-64 gap-1">
        <p className="font-medium wrap-anywhere">{decision.title}</p>
        <p className="text-sm text-text-secondary wrap-anywhere">
          {text.decidedBy(
            decision.decidedBy || messages.users.deletedStaff,
            formatWhen(decision.createdAt, language)
          )}{' '}
          · {decision.reason}
        </p>
      </div>
      {button(undo, decision.eventId, decision.title)}
    </li>
  );

  return (
    <div className="grid max-w-5xl gap-6">
      <header className="grid gap-2">
        <h1 className="text-2xl">{messages.nav.news}</h1>
        <p className="text-text-secondary">{text.lead}</p>
      </header>

      <section aria-labelledby="current-title" className={SECTION}>
        <div className="grid gap-1 p-5 md:px-6">
          <h2 id="current-title" className="text-lg font-medium">
            {text.currentTitle}
          </h2>
          <p className="text-sm text-text-secondary">{text.currentLead}</p>
        </div>
        {!configured ? (
          <p className="border-t border-border px-5 py-4 text-text-secondary md:px-6">
            {text.notConfigured}
          </p>
        ) : feed === null ? (
          <p role="alert" className="border-t border-border px-5 py-4 text-danger md:px-6">
            {text.feedFailed}
          </p>
        ) : feed.length === 0 ? (
          <p className="border-t border-border px-5 py-4 text-text-secondary md:px-6">
            {text.noEvents}
          </p>
        ) : (
          <ul>{feed.map(eventRow)}</ul>
        )}
      </section>

      {oldPins.length > 0 && (
        <section aria-labelledby="pins-title" className={SECTION}>
          <div className="grid gap-1 p-5 md:px-6">
            <h2 id="pins-title" className="text-lg font-medium">
              {text.oldPinsTitle}
            </h2>
            <p className="text-sm text-text-secondary">{text.oldPinsLead}</p>
          </div>
          <ul>{oldPins.map(decision => decisionRow(decision, 'unpin'))}</ul>
        </section>
      )}

      <section aria-labelledby="hidden-title" className={SECTION}>
        <div className="grid gap-1 p-5 md:px-6">
          <h2 id="hidden-title" className="text-lg font-medium">
            {text.hiddenTitle}
          </h2>
          <p className="text-sm text-text-secondary">{text.hiddenLead}</p>
        </div>
        {decisions === null ? (
          <p role="alert" className="border-t border-border px-5 py-4 text-danger md:px-6">
            {text.decisionsFailed}
          </p>
        ) : hidden.length === 0 ? (
          <p className="border-t border-border px-5 py-4 text-text-secondary md:px-6">
            {text.noHidden}
          </p>
        ) : (
          <ul>{hidden.map(decision => decisionRow(decision, 'unhide'))}</ul>
        )}
      </section>
    </div>
  );
}
