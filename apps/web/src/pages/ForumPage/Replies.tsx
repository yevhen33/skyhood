import { useState, type ReactElement } from 'react';
import { Button, CARD, classNames } from '@skyhood/ui';
import { ErrorState } from '../../components/ErrorState/ErrorState';
import { useReplies } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';
import { authorName, type ForumReply } from '../../lib/forumSchema';
import { peopleErrorText } from '../FriendsPage/peopleErrorText';
import { AuthorLine } from './AuthorLine';
import { ContentMenu } from './ContentMenu';
import { ForumText } from './ForumText';
import { HeartButton } from './HeartButton';
import type { ReplyTarget } from './ReplyDialog';

/** Shown under a reply before "More replies". */
const SHOWN_BELOW = 2;

interface ReplyItemProps {
  /** Null for a guest. */
  me: string | null;
  reply: ForumReply;
  /** The reply above is hidden: nobody else would see an answer. */
  isBelowHidden?: boolean;
  /** Unset where nobody can write. */
  onWrite?: (target: ReplyTarget) => void;
}

function ReplyItem({ me, reply, isBelowHidden, onWrite }: ReplyItemProps): ReactElement {
  const text = usePageT().forum;
  const name = authorName(reply, text.nameless);
  return (
    <article aria-label={text.replyBy(name)}>
      <AuthorLine content={reply}>
        {me !== null && (
          <ContentMenu
            me={me}
            kind="reply"
            content={reply}
            onEdit={onWrite && (() => onWrite({ to: 'edit', reply }))}
          />
        )}
      </AuthorLine>
      <ForumText text={reply.body} className="mt-2" />
      {reply.hidden && <p className="mt-2 text-sm text-danger">{text.hidden}</p>}
      <div className="flex items-center gap-2">
        <HeartButton kind="reply" content={reply} />
        {onWrite && !reply.hidden && !isBelowHidden && (
          <Button
            variant="text"
            aria-label={text.replyTo(name)}
            onClick={() => onWrite({ to: 'reply', reply, name })}>
            {text.reply}
          </Button>
        )}
      </div>
    </article>
  );
}

interface ReplyBranchProps extends ReplyItemProps {
  below: ForumReply[];
}

function ReplyBranch({ below, ...item }: ReplyBranchProps): ReactElement {
  const text = usePageT().forum;
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? below : below.slice(0, SHOWN_BELOW);
  const rest = below.length - shown.length;
  return (
    <li className="grid gap-2 py-4">
      <ReplyItem {...item} />
      {below.length > 0 && (
        <ul className="grid gap-4 border-l border-border pl-4">
          {shown.map(reply => (
            <li key={reply.id}>
              <ReplyItem {...item} reply={reply} isBelowHidden={item.reply.hidden} />
            </li>
          ))}
          {rest > 0 && (
            <li>
              <Button variant="text" className="-ml-3" onClick={() => setShowsAll(true)}>
                {text.moreReplies(rest)}
              </Button>
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

interface RepliesProps {
  /** Null for a guest. */
  me: string | null;
  thread: string;
  count: number;
  onWrite?: (target: ReplyTarget) => void;
}

export function Replies({ me, thread, count, onWrite }: RepliesProps): ReactElement | null {
  const t = usePageT();
  const text = t.forum;
  const replies = useReplies(thread);
  if (replies.isPending) {
    return (
      <p role="status" className="text-text-muted">
        {text.loading}
      </p>
    );
  }
  if (!replies.data) {
    return (
      <ErrorState
        message={peopleErrorText(replies.error, t)}
        onRetry={() => void replies.refetch()}
      />
    );
  }

  const all = replies.data.pages.flat();
  const branches = new Map<string, ForumReply[]>();
  for (const reply of all) {
    if (reply.parent_id === null) continue;
    branches.set(reply.parent_id, [...(branches.get(reply.parent_id) ?? []), reply]);
  }
  const top = all.filter(reply => reply.parent_id === null);
  if (top.length === 0) return <p className="text-text-secondary">{text.noReplies}</p>;
  return (
    <section aria-labelledby="replies-title" className={classNames(CARD, 'px-4 py-4 md:px-6')}>
      <h2 id="replies-title" className="font-sans text-lg font-medium">
        {text.repliesCount(count)}
      </h2>
      <ul className="grid divide-y divide-border">
        {top.map(reply => (
          <ReplyBranch
            key={reply.id}
            me={me}
            reply={reply}
            below={branches.get(reply.id) ?? []}
            onWrite={onWrite}
          />
        ))}
      </ul>
      {replies.hasNextPage && (
        <Button
          variant="secondary"
          disabled={replies.isFetchingNextPage}
          onClick={() => void replies.fetchNextPage()}>
          {text.showMore}
        </Button>
      )}
    </section>
  );
}
