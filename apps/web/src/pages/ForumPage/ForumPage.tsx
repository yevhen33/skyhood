import { Fragment, type ReactElement } from 'react';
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
import { NEW_THREAD_PATH } from '../../api/forum';
import { AccountFrame } from '../../components/AccountFrame/AccountFrame';
import { ErrorState } from '../../components/ErrorState/ErrorState';
import { useFeed, useThreadWeather, useTopicCounts } from '../../hooks/useForum';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { usePageMeta } from '../../hooks/usePageMeta';
import { usePageT } from '../../i18n/pages';
import { SCOPES, TOPICS, type ForumThread } from '../../lib/forumSchema';
import { isNotActive, peopleErrorText } from '../FriendsPage/peopleErrorText';
import { FilterLinks } from './FilterLinks';
import { TopicsCard, WeekCard } from './ForumAside';
import { filterPath, parseFilter, type FeedFilter } from './forumParams';
import { LostReplies } from './LostReplies';
import { ThreadCard } from './ThreadCard';

/** Tailwind's `xl`: room for a column next to the list, besides the menu of the account. */
const ASIDE_QUERY = '(min-width: 80rem)';
/** Without that column, the week comes after this many conversations. */
const WEEK_AFTER = 3;

const QUIET_CLOUD = formatAvatar({ character: 'calm', color: 'blue' });

const NO_THREADS: ForumThread[] = [];

interface FeedProps extends FeedFilter {
  hasAside: boolean;
}

function Feed({ scope, topic, hasAside }: FeedProps): ReactElement | null {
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
      {threads.map((thread, index) => (
        <Fragment key={thread.id}>
          <ThreadCard
            thread={thread}
            weather={thread.place_id === null ? undefined : weather.get(thread.place_id)}
          />
          {!hasAside && index === Math.min(WEEK_AFTER, threads.length) - 1 && <WeekCard />}
        </Fragment>
      ))}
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

interface AskCardProps {
  account: SignedIn;
}

/** Looks like a field, opens the form. */
function AskCard({ account: { profile, email } }: AskCardProps): ReactElement {
  const text = usePageT().forum;
  return (
    <Link
      to={NEW_THREAD_PATH}
      className={classNames(CARD, 'flex items-center gap-3 p-3 hover:border-text', FOCUS_RING)}>
      <Avatar value={profile.avatar} name={profile.display_name ?? profile.username ?? email} />
      <span className="min-w-0 flex-1 text-text-muted">{text.ask}</span>
      <span aria-hidden="true" className={buttonClassName('primary', 'max-sm:hidden')}>
        {text.write}
      </span>
    </Link>
  );
}

function TopicPills({ scope, topic: current }: FeedFilter): ReactElement {
  const text = usePageT().forum;
  const { data: counts } = useTopicCounts();
  return (
    <FilterLinks
      label={text.topicsTitle}
      links={[null, ...TOPICS].map(topic => ({
        key: topic ?? 'all',
        to: filterPath({ scope, topic }),
        isCurrent: topic === current,
        label: topic ? (
          <>
            {text.topics[topic]}
            {counts?.[topic] && <span className="opacity-70">{counts[topic]}</span>}
          </>
        ) : (
          text.allTopics
        )
      }))}
    />
  );
}

export default function ForumPage(): ReactElement {
  const text = usePageT().forum;
  usePageMeta(text.meta.title, text.meta.description, { noIndex: true });
  const [params] = useSearchParams();
  const filter = parseFilter(params);
  const hasAside = useMediaQuery(ASIDE_QUERY);
  return (
    <AccountFrame
      title={text.title}
      lead={text.lead}
      wide
      header={
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h1 className="text-2xl">{text.title}</h1>
          <FilterLinks
            label={text.scopesTitle}
            links={SCOPES.map(scope => ({
              key: scope,
              to: filterPath({ ...filter, scope }),
              isCurrent: scope === filter.scope,
              label: text.scopes[scope]
            }))}
          />
        </div>
      }>
      {account => (
        <div className="flex items-start gap-6">
          <div className="grid min-w-0 flex-1 grid-cols-1 gap-4">
            {!hasAside && <TopicPills {...filter} />}
            <AskCard account={account} />
            <Feed {...filter} hasAside={hasAside} />
            {filter.scope === 'mine' && !filter.topic && <LostReplies me={account.id} />}
          </div>
          {hasAside && (
            <div className="grid w-64 shrink-0 gap-4">
              <TopicsCard {...filter} />
              <WeekCard />
            </div>
          )}
        </div>
      )}
    </AccountFrame>
  );
}
