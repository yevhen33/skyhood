import { useState, type ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router';
import { CARD, classNames, FOCUS_RING } from '@skyhood/ui';
import { FORUM_PATH, threadPath } from '../../api/forum';
import { AccountFrame } from '../../components/AccountFrame/AccountFrame';
import { ErrorState } from '../../components/ErrorState/ErrorState';
import { useThread, useThreadWeather } from '../../hooks/useForum';
import { usePageMeta } from '../../hooks/usePageMeta';
import { usePageT } from '../../i18n/pages';
import { isGone, isNotActive, peopleErrorText } from '../FriendsPage/peopleErrorText';
import { BackLink } from './BackLink';
import { ContentMenu } from './ContentMenu';
import { Replies } from './Replies';
import { ReplyDialog, type ReplyTarget } from './ReplyDialog';
import { ThreadCard } from './ThreadCard';
import { UsernameNotice } from './UsernameNotice';

interface ThreadProps {
  me: string;
  id: string;
  hasUsername: boolean;
}

function Thread({ me, id, hasUsername }: ThreadProps): ReactElement | null {
  const t = usePageT();
  const text = t.forum;
  const navigate = useNavigate();
  const { data: thread, error, isPending, refetch } = useThread(id);
  const weather = useThreadWeather(thread ? [thread] : []);
  const [target, setTarget] = useState<ReplyTarget>();
  const [wasSent, setWasSent] = useState(false);

  if (isPending) {
    return (
      <p role="status" className="text-text-muted">
        {text.loading}
      </p>
    );
  }
  // Also when it was there a moment ago: deleted or hidden since.
  if (!thread || isGone(error)) {
    if (isNotActive(error)) return null;
    return isGone(error) ? (
      <ErrorState title={text.goneTitle} message={text.goneText} />
    ) : (
      <ErrorState
        message={error ? peopleErrorText(error, t) : t.account.failed}
        onRetry={() => void refetch()}
      />
    );
  }

  const canWrite = hasUsername && !thread.hidden;
  const write = (next: ReplyTarget) => {
    setWasSent(false);
    setTarget(next);
  };
  return (
    <div className="grid gap-4">
      <ThreadCard
        thread={thread}
        weather={thread.place_id === null ? undefined : weather.get(thread.place_id)}
        isOpen
        menu={
          <ContentMenu
            me={me}
            kind="thread"
            content={thread}
            onEdit={() => void navigate(`${threadPath(id)}/edit`)}
            onDeleted={() => void navigate(FORUM_PATH, { replace: true })}
          />
        }
      />
      {!hasUsername && <UsernameNotice />}
      {canWrite && (
        <button
          type="button"
          onClick={() => write({ to: 'thread' })}
          className={classNames(
            CARD,
            'min-h-13 cursor-pointer px-5 text-left text-text-muted hover:border-text',
            FOCUS_RING
          )}>
          {text.yourReply}
        </button>
      )}
      {/* Always mounted, so that the answer is announced. */}
      <p role="status" className="text-sm text-good empty:sr-only">
        {wasSent && text.replySent}
      </p>
      <Replies me={me} thread={id} count={thread.replies} onWrite={canWrite ? write : undefined} />
      <ReplyDialog
        thread={id}
        target={target}
        onClose={() => setTarget(undefined)}
        onSaved={saved => {
          // Another one may be open by now.
          setTarget(current => (current === saved ? undefined : current));
          setWasSent(true);
        }}
      />
    </div>
  );
}

export default function ThreadPage(): ReactElement {
  const text = usePageT().forum;
  const { id = '' } = useParams();
  // Never the title of the conversation: it would stay in the history of a shared computer.
  usePageMeta(text.meta.title, text.meta.description, { noIndex: true });
  return (
    <AccountFrame
      title={text.title}
      lead={text.lead}
      wide
      header={<BackLink to={FORUM_PATH} label={text.title} />}>
      {account => (
        <Thread
          key={`${account.id} ${id}`}
          me={account.id}
          id={id}
          hasUsername={account.profile.username !== null}
        />
      )}
    </AccountFrame>
  );
}
