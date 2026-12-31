import type { ReactElement } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  Avatar,
  Button,
  buttonClassName,
  CARD,
  classNames,
  FOCUS_RING,
  formatAvatar
} from '@skyhood/ui';
import type { SignedIn } from '../../api/account';
import { ErrorState } from '../../components/ErrorState/ErrorState';
import { FilterLinks } from '../../components/FilterLinks/FilterLinks';
import WeekCard from '../../components/WeekCard/WeekCard';
import { NEW_THREAD_PATH } from '../../config/forumPaths';
import { useFeed, useThreadWeather } from '../../hooks/useForum';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { usePageMeta } from '../../hooks/usePageMeta';
import { usePageT } from '../../i18n/pages';
import {
  isOpenScope,
  OPEN_SCOPES,
  SCOPES,
  type ForumThread,
  type Scope
} from '../../lib/forumSchema';
import { isNotActive, peopleErrorText } from '../FriendsPage/peopleErrorText';
import { SectionsCard } from './ForumAside';
import { ForumFrame } from './ForumFrame';
import { filterPath, parseFilter, type FeedFilter } from './forumParams';
import { LostReplies } from './LostReplies';
import { MySuggestions } from './MySuggestions';
import { useSignInPrompt } from './signInPrompt';
import { SuggestSection } from './SuggestSection';
import { useShownSections } from './useShownSections';
import { ThreadRow } from './ThreadCard';

/** Tailwind's `xl`: room for a column next to the list, besides the menu of the account. */
const ASIDE_QUERY = '(min-width: 80rem)';
/** `lg`: without an account there is no menu. */
const GUEST_ASIDE_QUERY = '(min-width: 64rem)';
const QUIET_CLOUD = formatAvatar({ character: 'calm', color: 'blue' });

const NO_THREADS: ForumThread[] = [];

function Feed({ scope, topic }: FeedFilter): ReactElement | null {
  const t = usePageT();
  const text = t.forum;
  const feed = useFeed(scope, topic);
  // A conversation with a new reply moves up, so it can be on two pages for a moment.
  const threads = feed.data
    ? [...new Map(feed.data.pages.flat().map(thread => [thread.id, thread])).values()]
    : NO_THREADS;
  const weather = useThreadWeather(threads);

  if (feed.isPending) {
    return (
      <p role="status" className="text-text-muted">
        {text.loading}
      </p>
    );
  }
  if (!feed.data) {
    // The notice above says it already.
    if (isNotActive(feed.error)) return null;
    return (
      <ErrorState message={peopleErrorText(feed.error, t)} onRetry={() => void feed.refetch()} />
    );
  }
  if (threads.length === 0) {
    return (
      <div className={classNames(CARD, 'grid justify-items-center gap-2 px-4 py-12 text-center')}>
        <Avatar value={QUIET_CLOUD} name="" size="lg" />
        <h2 className="mt-2 font-sans text-lg font-medium">{text.empty.title}</h2>
        <p className="text-text-secondary">{text.empty[scope]}</p>
      </div>
    );
  }
  return (
    <>
      <ul className={classNames(CARD, 'divide-y divide-border px-4 md:px-6')}>
        {threads.map(thread => (
          <ThreadRow
            key={thread.id}
            thread={thread}
            weather={thread.place_id === null ? undefined : weather.get(thread.place_id)}
          />
        ))}
      </ul>
      {feed.hasNextPage && (
        <Button
          variant="secondary"
          className="justify-self-start"
          disabled={feed.isFetchingNextPage}
          onClick={() => void feed.fetchNextPage()}>
          {text.showMore}
        </Button>
      )}
    </>
  );
}

interface ForumHeaderProps {
  filter: FeedFilter;
  scopes: readonly Scope[];
}

function ForumHeader({ filter, scopes }: ForumHeaderProps): ReactElement {
  const text = usePageT().forum;
  const askToSignIn = useSignInPrompt();
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-6">
        <h1 className="text-2xl">{text.title}</h1>
        {askToSignIn ? (
          <Button onClick={askToSignIn}>{text.write}</Button>
        ) : (
          <Link to={NEW_THREAD_PATH} className={buttonClassName('primary')}>
            {text.write}
          </Link>
        )}
      </div>
      <nav aria-label={text.scopesTitle} className="-mx-4 overflow-x-auto px-4">
        <ul className="flex gap-6">
          {scopes.map(scope => {
            const isCurrent = scope === filter.scope;
            return (
              <li key={scope} className="shrink-0">
                <Link
                  to={filterPath({ ...filter, scope })}
                  aria-current={isCurrent ? 'true' : undefined}
                  className={classNames(
                    'flex min-h-11 items-center border-b-2',
                    isCurrent
                      ? 'border-text font-medium text-text'
                      : 'border-transparent text-text-secondary hover:text-text',
                    FOCUS_RING
                  )}>
                  {text.scopes[scope]}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function SectionPills({ scope, topic: current }: FeedFilter): ReactElement {
  const text = usePageT().forum;
  const sections = useShownSections(current);
  return (
    <FilterLinks
      label={text.topicsTitle}
      links={[
        {
          key: '',
          to: filterPath({ scope, topic: null }),
          isCurrent: current === null,
          label: text.allTopics
        },
        ...sections.map(({ slug, name, threads }) => ({
          key: slug,
          to: filterPath({ scope, topic: slug }),
          isCurrent: slug === current,
          label: (
            <>
              {name}
              {threads > 0 && <span className="opacity-70">{threads}</span>}
            </>
          )
        }))
      ]}>
      <SuggestSection />
    </FilterLinks>
  );
}

interface ForumContentProps {
  /** Null for a guest. */
  account: SignedIn | null;
  filter: FeedFilter;
}

function ForumContent({ account, filter: { scope, topic } }: ForumContentProps): ReactElement {
  const hasAside = useMediaQuery(account ? ASIDE_QUERY : GUEST_ASIDE_QUERY);
  // An address with "Mine" that was sent to somebody without an account.
  const filter: FeedFilter = {
    scope: account || isOpenScope(scope) ? scope : 'all',
    topic
  };
  return (
    <div className="flex items-start gap-6">
      <div className="grid min-w-0 flex-1 grid-cols-1 gap-4">
        {!hasAside && <SectionPills {...filter} />}
        {account && scope === 'mine' && !topic && <MySuggestions me={account.id} />}
        <Feed {...filter} />
        {account && scope === 'mine' && !topic && <LostReplies me={account.id} />}
      </div>
      {hasAside && (
        <div className="grid w-64 shrink-0 gap-4">
          <SectionsCard {...filter} />
          <WeekCard />
        </div>
      )}
    </div>
  );
}

export default function ForumPage(): ReactElement {
  const text = usePageT().forum;
  const [params] = useSearchParams();
  const filter = parseFilter(params);
  usePageMeta(text.meta.title, text.meta.description, { noIndex: filter.scope !== 'all' });
  return (
    <ForumFrame
      header={<ForumHeader filter={filter} scopes={SCOPES} />}
      guestHeader={
        <ForumHeader
          filter={isOpenScope(filter.scope) ? filter : { ...filter, scope: 'all' }}
          scopes={OPEN_SCOPES}
        />
      }>
      {account => <ForumContent account={account} filter={filter} />}
    </ForumFrame>
  );
}
