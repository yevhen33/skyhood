import type { ReactElement, ReactNode } from 'react';
import { Avatar } from '@skyhood/ui';
import { useWrittenAt } from '../../hooks/useWrittenAt';
import { usePageT } from '../../i18n/pages';
import { authorName, type ForumAuthor, type ForumReply } from '../../lib/forumSchema';

interface AuthorLineProps {
  content: ForumAuthor & Pick<ForumReply, 'created_at' | 'edited_at'>;
  /** Before the time, such as the topic. */
  before?: string;
  /** On the right: a badge or a menu. */
  children?: ReactNode;
}

export function AuthorLine({ content, before, children }: AuthorLineProps): ReactElement {
  const text = usePageT().forum;
  const time = useWrittenAt(content.created_at);
  const name = authorName(content, text.nameless);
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
