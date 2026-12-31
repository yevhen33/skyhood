import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { Card, classNames, FOCUS_RING, TEXT_LINK } from '@skyhood/ui';
import { FORUM_PATH, threadPath } from '../../config/forumPaths';
import { useWeek } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';

interface WeekCardProps {
  /** Outside the forum: side by side where there is room, with a way to the forum. */
  isOutside?: boolean;
  className?: string;
}

/** The most discussed conversations of the week. Nothing when it was quiet. */
export default function WeekCard({ isOutside, className }: WeekCardProps): ReactElement | null {
  const text = usePageT().forum;
  const { data: threads } = useWeek();
  if (!threads || threads.length === 0) return null;
  return (
    <Card
      title={text.weekTitle}
      note={
        isOutside && (
          <Link to={FORUM_PATH} className={TEXT_LINK}>
            {text.toForum}
          </Link>
        )
      }
      className={className}>
      <ul className={classNames('mt-3 grid gap-4', isOutside && 'md:grid-cols-3')}>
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
