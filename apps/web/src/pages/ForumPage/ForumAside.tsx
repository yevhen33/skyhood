import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { Card, classNames, FOCUS_RING } from '@skyhood/ui';
import { threadPath } from '../../api/forum';
import { useTopicCounts, useWeek } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';
import { TOPICS } from '../../lib/forumSchema';
import { filterPath, type FeedFilter } from './forumParams';

/** Every topic with the number of its conversations. */
export function TopicsCard({ scope, topic: current }: FeedFilter): ReactElement {
  const text = usePageT().forum;
  const { data: counts } = useTopicCounts();
  // The way back to all of them, once one is picked.
  const topics = current ? ([null, ...TOPICS] as const) : TOPICS;
  return (
    <Card title={text.topicsTitle}>
      <ul className="mt-2 grid">
        {topics.map(topic => (
          <li key={topic ?? 'all'}>
            <Link
              to={filterPath({ scope, topic })}
              aria-current={topic !== null && topic === current ? 'true' : undefined}
              className={classNames(
                'flex min-h-11 items-center justify-between gap-3 rounded-md hover:text-accent',
                topic !== null && topic === current && 'font-medium text-accent',
                FOCUS_RING
              )}>
              {topic ? text.topics[topic] : text.allTopics}
              {topic && counts?.[topic] && (
                <span className="text-sm text-text-muted">{counts[topic]}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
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
