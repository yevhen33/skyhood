import type { ReactElement, ReactNode } from 'react';
import { Avatar } from '@skyhood/ui';
import { useNow } from '../../hooks/useNow';
import { useLanguage, useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { authorOf, type ForumAuthor, type ForumReply } from '../../lib/forumSchema';
import { formatTimeAgo } from '../../lib/format';
import { personName } from '../../lib/peopleSchema';

const DAY_MS = 24 * 60 * 60 * 1000;

interface AuthorLineProps {
  content: ForumAuthor & Pick<ForumReply, 'created_at' | 'edited_at'>;
  /** Before the time, such as the topic. */
  before?: string;
  /** On the right: a badge or a menu. */
  children?: ReactNode;
}

export function AuthorLine({ content, before, children }: AuthorLineProps): ReactElement {
  const t = useT();
  const text = usePageT().forum;
  const language = useLanguage();
  const now = useNow();
  const written = new Date(content.created_at);
  const isRecent = now.getTime() - written.getTime() < DAY_MS;
  const time = isRecent
    ? formatTimeAgo(written.getTime(), now.getTime(), t)
    : written.toLocaleDateString(language, { dateStyle: 'medium' });
  const name = personName(authorOf(content));
  return (
    <div className="flex items-center gap-3">
      <Avatar value={content.avatar} name={name} />
      <p className="grid min-w-0 flex-1 text-sm wrap-anywhere">
        <span className="font-medium">{name}</span>
        <span className="text-text-muted">
          {before && `${before} · `}
          <time dateTime={content.created_at}>{time}</time>
          {content.edited_at && ` · ${text.edited}`}
        </span>
      </p>
      {children}
    </div>
  );
}
