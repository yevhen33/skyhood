import { useState, type ReactElement } from 'react';
import { Button, Dialog, TextArea } from '@skyhood/ui';
import { useSaveReply } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';
import { MAX_REPLY_LENGTH, type ForumReply } from '../../lib/forumSchema';
import { peopleErrorText } from '../FriendsPage/peopleErrorText';

/** What is written: an answer to the conversation, to a reply, or a change of one's own reply. */
export type ReplyTarget =
  | { to: 'thread' }
  | { to: 'reply'; reply: ForumReply; name: string }
  | { to: 'edit'; reply: ForumReply };

interface ReplyFormProps {
  thread: string;
  target: ReplyTarget;
  onSaved: () => void;
}

function ReplyForm({ thread, target, onSaved }: ReplyFormProps): ReactElement {
  const t = usePageT();
  const text = t.forum;
  const save = useSaveReply(thread);
  const [body, setBody] = useState(target.to === 'edit' ? target.reply.body : '');
  return (
    <form
      className="grid gap-6"
      onSubmit={event => {
        event.preventDefault();
        if (!body.trim() || save.isPending) return;
        save.mutate(
          {
            body,
            parent: target.to === 'reply' ? target.reply.id : undefined,
            edited: target.to === 'edit' ? target.reply.id : undefined
          },
          { onSuccess: onSaved }
        );
      }}>
      <TextArea
        label={text.replyLabel}
        rows={6}
        maxLength={MAX_REPLY_LENGTH}
        value={body}
        onChange={event => setBody(event.target.value)}
      />
      <Button type="submit" disabled={!body.trim() || save.isPending}>
        {target.to === 'edit' ? text.save : text.send}
      </Button>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {save.isError && peopleErrorText(save.error, t)}
      </p>
    </form>
  );
}

interface ReplyDialogProps {
  thread: string;
  target: ReplyTarget | undefined;
  onClose: () => void;
  onSaved: () => void;
}

/**
 * A dialog, not a field on the page: on phones a field above the tab bar would end up behind the
 * keyboard.
 */
export function ReplyDialog({ thread, target, onClose, onSaved }: ReplyDialogProps): ReactElement {
  const t = usePageT();
  const text = t.forum;
  const title =
    target?.to === 'edit'
      ? text.editReply
      : target?.to === 'reply'
        ? text.replyTo(target.name)
        : text.yourReply;
  return (
    <Dialog
      open={target !== undefined}
      onClose={onClose}
      title={title}
      closeLabel={t.account.cancel}
      hasSearch>
      {target && (
        <ReplyForm
          key={target.to === 'thread' ? 'thread' : target.reply.id}
          thread={thread}
          target={target}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}
