import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { CARD, classNames, TEXT_LINK, TextField } from '@skyhood/ui';
import { FormDialog, type FormDialogText } from '@/components/FormDialog';
import { PostFields } from '@/components/news-sections/PostFields';
import { ReasonButton, type ReasonText } from '@/components/ReasonButton';
import { SectionNameFields } from '@/components/sections/SectionNameFields';
import { getLanguage, getMessages } from '@/i18n';
import { MAX_URL_LENGTH } from '@/lib/newsSectionForms';
import {
  loadNewsSections,
  type NewsFeed,
  type NewsPost,
  type NewsSection
} from '@/lib/newsSections';
import { SECTION_NAME_LENGTH } from '@/lib/sectionTabs';
import { getStaffMember } from '@/lib/staff';
import { formatDate } from '@/lib/time';
import {
  addFeed,
  closeNewsSection,
  removeFeed,
  removePost,
  saveNewsSection,
  savePost
} from './actions';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.newsSections };
}

const ROW =
  'flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border py-4';
const CHIP = 'rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium text-text-secondary';

export default async function NewsSectionsPage(): Promise<ReactElement> {
  const [messages, language, staff] = await Promise.all([
    getMessages(),
    getLanguage(),
    getStaffMember()
  ]);
  const text = messages.newsSections;
  const header = (
    <header className="grid gap-2">
      <h1 className="text-2xl">{messages.nav.newsSections}</h1>
      <p className="text-text-secondary">{text.lead}</p>
    </header>
  );
  if (staff?.role !== 'admin') {
    return (
      <div className="grid max-w-4xl gap-6">
        {header}
        <p>{messages.forumSections.adminsOnly}</p>
      </div>
    );
  }

  const sections = await loadNewsSections().catch((error: unknown) => {
    console.error(
      'Loading the news sections failed',
      error instanceof Error ? error.message : error
    );
    return null;
  });

  const formText = (label: string, title: string, save: string): FormDialogText => ({
    label,
    title,
    save,
    cancel: messages.users.cancel,
    errors: messages.actionErrors
  });
  const reasonText: ReasonText = {
    reasonLabel: messages.reports.reasonLabel,
    reasonHint: messages.reports.reasonHint,
    cancel: messages.users.cancel,
    errors: messages.actionErrors
  };
  const postText = {
    languages: messages.newsletter.form.languages,
    title: text.postTitle,
    body: text.postBody,
    url: text.postUrl
  };

  const postRow = (section: NewsSection, post: NewsPost) => (
    <li key={post.id} className={ROW}>
      <div className="grid min-w-0 flex-1 basis-64 gap-1">
        <h3 className="text-base font-medium wrap-anywhere">{post.titles[language]}</h3>
        <p className="text-sm wrap-anywhere whitespace-pre-line text-text-secondary">
          {post.bodies[language]}
        </p>
        <p className="text-sm text-text-secondary">{formatDate(post.createdAt, language)}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <FormDialog
          act={savePost}
          fields={{ section: section.slug, post: String(post.id) }}
          variant="secondary"
          text={formText(text.edit, text.editTitle, text.save)}>
          <PostFields post={post} text={postText} />
        </FormDialog>
        <ReasonButton
          act={removePost}
          fields={{ post: String(post.id) }}
          label={text.remove}
          title={text.removeTitle(post.titles[language])}
          effect={text.removePostEffect}
          variant="text"
          confirmVariant="danger"
          text={reasonText}
        />
      </div>
    </li>
  );

  const feedRow = (feed: NewsFeed) => (
    <li key={feed.id} className={ROW}>
      <div className="grid min-w-0 flex-1 basis-64 gap-1">
        <h3 className="flex flex-wrap items-center gap-2 text-base font-medium wrap-anywhere">
          {feed.name}
          {feed.isBroken && <span className={CHIP}>{text.broken}</span>}
        </h3>
        <p className="text-sm wrap-anywhere text-text-secondary">
          {feed.url} ·{' '}
          <a href={feed.termsUrl} target="_blank" rel="noreferrer" className={TEXT_LINK}>
            {text.terms}
          </a>
        </p>
      </div>
      <ReasonButton
        act={removeFeed}
        fields={{ feed: String(feed.id) }}
        label={text.remove}
        title={text.removeTitle(feed.name)}
        effect={text.removeFeedEffect}
        variant="text"
        confirmVariant="danger"
        text={reasonText}
      />
    </li>
  );

  const sectionCard = (section: NewsSection) => {
    const name = section.names[language];
    const action = section.isClosed ? 'reopen' : 'close';
    return (
      <li key={section.slug}>
        <section
          aria-labelledby={`section-${section.slug}`}
          className={classNames(CARD, 'grid gap-4 p-5 md:px-6')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id={`section-${section.slug}`}
              className="flex min-w-0 flex-wrap items-center gap-2 text-lg font-medium wrap-anywhere">
              {name}
              {section.isClosed && <span className={CHIP}>{messages.forumSections.closed}</span>}
            </h2>
            <div className="flex flex-wrap gap-2">
              <FormDialog
                act={saveNewsSection}
                fields={{ section: section.slug }}
                variant="text"
                text={formText(
                  messages.forumSections.rename,
                  messages.forumSections.renameTitle(name),
                  text.save
                )}>
                <SectionNameFields labels={messages.forumSections.names} names={section.names} />
              </FormDialog>
              <ReasonButton
                // A new one after the change, so that its dialog is closed.
                key={action}
                act={closeNewsSection}
                fields={{ section: section.slug, closed: String(!section.isClosed) }}
                label={messages.forumSections.actions[action]}
                title={messages.forumSections.confirm[action](name)}
                effect={text.effects[action]}
                variant="text"
                confirmVariant={section.isClosed ? 'primary' : 'danger'}
                text={reasonText}
              />
            </div>
          </div>
          {section.posts.length + section.feeds.length > 0 ? (
            <ul>
              {section.posts.map(post => postRow(section, post))}
              {section.feeds.map(feedRow)}
            </ul>
          ) : (
            <p className="text-text-secondary">{text.emptySection}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <FormDialog
              act={savePost}
              fields={{ section: section.slug }}
              variant="primary"
              text={formText(text.write, text.writeTitle(name), text.publish)}>
              <PostFields text={postText} />
            </FormDialog>
            <FormDialog
              act={addFeed}
              fields={{ section: section.slug }}
              variant="secondary"
              text={formText(text.addFeed, text.addFeed, text.save)}>
              <p className="text-text-secondary">{text.feedLead}</p>
              <TextField
                name="name"
                label={text.feedName}
                required
                autoComplete="off"
                maxLength={SECTION_NAME_LENGTH.max}
              />
              <TextField
                name="url"
                type="url"
                inputMode="url"
                label={text.feedUrl}
                placeholder="https://"
                required
                autoComplete="off"
                maxLength={MAX_URL_LENGTH}
              />
              <TextField
                name="terms"
                type="url"
                inputMode="url"
                label={text.feedTerms}
                hint={text.feedTermsHint}
                placeholder="https://"
                required
                autoComplete="off"
                maxLength={MAX_URL_LENGTH}
              />
            </FormDialog>
          </div>
        </section>
      </li>
    );
  };

  return (
    <div className="grid max-w-4xl gap-6">
      {header}
      {sections === null ? (
        <p role="alert" className="text-danger">
          {messages.forumSections.loadFailed}
        </p>
      ) : (
        <>
          <FormDialog
            act={saveNewsSection}
            variant="primary"
            text={formText(
              messages.forumSections.add,
              messages.forumSections.add,
              messages.forumSections.open
            )}>
            <SectionNameFields labels={messages.forumSections.names} />
          </FormDialog>
          {sections.length > 0 && <ul className="grid gap-4">{sections.map(sectionCard)}</ul>}
        </>
      )}
    </div>
  );
}
