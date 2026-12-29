import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { CARD, classNames, FOCUS_RING, TEXT_LINK } from '@skyhood/ui';
import { FormDialog } from '@/components/FormDialog';
import { ReasonButton } from '@/components/ReasonButton';
import { SectionNameFields } from '@/components/sections/SectionNameFields';
import { SuggestionForm } from '@/components/sections/SuggestionForm';
import { getLanguage, getMessages } from '@/i18n';
import {
  countNewSuggestions,
  loadSections,
  loadSuggestions,
  type ForumSection,
  type SectionSuggestion
} from '@/lib/forumSections';
import { countSame, isSectionTab, SECTION_TABS } from '@/lib/sectionTabs';
import { getStaffMember } from '@/lib/staff';
import { formatWhen } from '@/lib/time';
import { closeSection, saveSection } from './actions';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.sections };
}

interface SectionsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const CARD_CLASS = classNames(CARD, 'grid gap-4 p-5 md:px-6');

export default async function SectionsPage({
  searchParams
}: SectionsPageProps): Promise<ReactElement> {
  const [params, messages, language, staff] = await Promise.all([
    searchParams,
    getMessages(),
    getLanguage(),
    getStaffMember()
  ]);
  const text = messages.forumSections;
  const header = (
    <header className="grid gap-2">
      <h1 className="text-2xl">{messages.nav.sections}</h1>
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

  const tab = isSectionTab(params.tab) ? params.tab : 'new';
  let sections: ForumSection[] = [];
  let suggestions: SectionSuggestion[] = [];
  let newCount: number | null = null;
  let hasFailed = false;
  try {
    [sections, suggestions, newCount] = await Promise.all([
      tab === 'open' ? loadSections() : [],
      tab === 'open' ? [] : loadSuggestions(tab),
      countNewSuggestions()
    ]);
  } catch (error) {
    console.error('Loading the sections failed', error instanceof Error ? error.message : error);
    hasFailed = true;
  }

  const dialogText = {
    cancel: messages.users.cancel,
    errors: messages.actionErrors
  };

  const byline = ({ author, at }: SectionSuggestion) => (
    <p className="text-sm text-text-secondary wrap-anywhere">
      <Link href={`/users/${author.id}`} className={TEXT_LINK}>
        {author.name || messages.users.noName}
      </Link>
      {author.username && ` · @${author.username}`} · {formatWhen(at, language)}
    </p>
  );

  const suggestionCard = (suggestion: SectionSuggestion) => {
    const same = tab === 'new' ? countSame(suggestion.name, suggestions) : 0;
    return (
      <li key={suggestion.id}>
        <article aria-labelledby={`suggestion-${suggestion.id}`} className={CARD_CLASS}>
          <div className="grid gap-1">
            <h2 id={`suggestion-${suggestion.id}`} className="text-lg font-medium wrap-anywhere">
              {suggestion.name}
            </h2>
            {byline(suggestion)}
            {same > 0 && <p className="text-sm text-text-secondary">{text.same(same)}</p>}
          </div>
          <p className="wrap-anywhere whitespace-pre-line">{suggestion.description}</p>
          {tab === 'new' ? (
            <SuggestionForm
              suggestion={suggestion.id}
              names={{ [language]: suggestion.name }}
              text={{
                names: text.names,
                answer: text.answer,
                answerHint: text.answerHint,
                open: text.open,
                decline: text.decline,
                errors: messages.actionErrors
              }}
            />
          ) : (
            <p className="text-sm wrap-anywhere text-text-secondary">
              {text.answered}: {suggestion.answer}
            </p>
          )}
        </article>
      </li>
    );
  };

  const sectionRow = (section: ForumSection) => {
    const action = section.isClosed ? 'reopen' : 'close';
    const name = section.names[language];
    return (
      <li
        key={section.slug}
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border px-5 py-4 first:border-t-0 md:px-6">
        <div className="grid min-w-0 flex-1 basis-64 gap-1">
          <h2 className="flex flex-wrap items-center gap-2 text-base font-medium wrap-anywhere">
            {name}
            {section.isClosed && (
              <span className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-text-secondary">
                {text.closed}
              </span>
            )}
          </h2>
          <p className="text-sm wrap-anywhere text-text-secondary">
            {Object.values(section.names)
              .filter(other => other !== name)
              .concat(text.threads(section.threads))
              .join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <FormDialog
            act={saveSection}
            fields={{ section: section.slug }}
            variant="secondary"
            text={{
              ...dialogText,
              label: text.rename,
              title: text.renameTitle(name),
              save: text.save
            }}>
            <SectionNameFields labels={text.names} names={section.names} />
          </FormDialog>
          <ReasonButton
            // A new one after the change, so that its dialog is closed.
            key={action}
            act={closeSection}
            fields={{ section: section.slug, closed: String(!section.isClosed) }}
            label={text.actions[action]}
            title={text.confirm[action](name)}
            effect={text.effects[action]}
            variant="text"
            confirmVariant={section.isClosed ? 'primary' : 'danger'}
            text={{
              reasonLabel: messages.reports.reasonLabel,
              reasonHint: messages.reports.reasonHint,
              cancel: messages.users.cancel,
              errors: messages.actionErrors
            }}
          />
        </div>
      </li>
    );
  };

  return (
    <div className="grid max-w-4xl gap-6">
      {header}
      <nav aria-label={text.tabsLabel}>
        <ul className="flex flex-wrap gap-2">
          {SECTION_TABS.map(value => (
            <li key={value}>
              <Link
                href={`/sections?tab=${value}`}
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

      {hasFailed ? (
        <p role="alert" className="text-danger">
          {text.loadFailed}
        </p>
      ) : tab === 'open' ? (
        <>
          <ul className={classNames(CARD, 'overflow-hidden')}>{sections.map(sectionRow)}</ul>
          <FormDialog
            act={saveSection}
            variant="primary"
            text={{ ...dialogText, label: text.add, title: text.add, save: text.open }}>
            <SectionNameFields labels={text.names} />
          </FormDialog>
        </>
      ) : suggestions.length === 0 ? (
        <p className="text-text-secondary">{text.empty[tab]}</p>
      ) : (
        <ul className="grid gap-4">{suggestions.map(suggestionCard)}</ul>
      )}
    </div>
  );
}
