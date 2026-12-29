import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { Card, classNames, FOCUS_RING } from '@skyhood/ui';
import { threadPath } from '../../config/forumPaths';
import { useWeek } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';
import { filterPath, type FeedFilter } from './forumParams';
import { SuggestSection } from './SuggestSection';
import { useShownSections } from './useShownSections';

/** Every section with the number of its conversations. */
export function SectionsCard({ scope, topic: current }: FeedFilter): ReactElement {
  const text = usePageT().forum;
  const sections = useShownSections(current);
  const link = (slug: string | null, name: string, threads = 0) => {
    const isCurrent = slug !== null && slug === current;
    return (
      <li key={slug ?? ''}>
        <Link
          to={filterPath({ scope, topic: slug })}
          aria-current={isCurrent ? 'true' : undefined}
          className={classNames(
            'flex min-h-11 items-center justify-between gap-3 rounded-md hover:text-accent',
            isCurrent && 'font-medium text-accent',
            FOCUS_RING
          )}>
          <span className="min-w-0 wrap-anywhere">{name}</span>
          {threads > 0 && <span className="text-sm text-text-muted">{threads}</span>}
        </Link>
      </li>
    );
  };
  return (
    <Card title={text.topicsTitle}>
      <ul className="mt-2 grid">
        {/* The way back to all of them, once one is picked. */}
        {current && link(null, text.allTopics)}
        {sections.map(({ slug, name, threads }) => link(slug, name, threads))}
      </ul>
      <SuggestSection />
    </Card>
  );
}

/** Nothing when the week was quiet. */
export function WeekCard(): ReactElement | null {
  const text = usePageT().forum;
  const { data: threads } = useWeek();
  if (!threads || threads.length === 0) return null;
  return (
    <Card title={text.weekTitle}>
      <ul className="mt-3 grid gap-4">
        {threads.map(thread => (
          <li key={thread.id}>
            <Link
              to={threadPath(thread.id)}
              className={classNames('rounded-md wrap-anywhere hover:text-accent', FOCUS_RING)}>
              {thread.title}
            </Link>
            <p className="text-sm text-text-muted">{text.repliesCount(thread.replies)}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
