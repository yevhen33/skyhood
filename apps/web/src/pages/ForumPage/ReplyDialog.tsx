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
  isPublic: boolean;
  target: ReplyTarget;
  body: string;
  onChange: (body: string) => void;
  onSaved: () => void;
}

function ReplyForm({
  thread,
  isPublic,
  target,
  body,
  onChange,
  onSaved
}: ReplyFormProps): ReactElement {
  const t = usePageT();
  const text = t.forum;
  const save = useSaveReply(thread, onSaved);
  return (
    <form
      className="grid gap-6"
      onSubmit={event => {
        event.preventDefault();
        if (!body.trim() || save.isPending) return;
        save.mutate({
          body,
          parent: target.to === 'reply' ? target.reply.id : undefined,
          edited: target.to === 'edit' ? target.reply.id : undefined
        });
      }}>
      <TextArea
        label={text.replyLabel}
        rows={6}
        maxLength={MAX_REPLY_LENGTH}
        value={body}
        onChange={event => onChange(event.target.value)}
      />
      {isPublic && <p className="text-sm text-text-secondary">{text.publicReply}</p>}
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
  /** Anyone can read the conversation, also without an account. */
  isPublic: boolean;
  target: ReplyTarget | undefined;
  onClose: () => void;
  onSaved: (target: ReplyTarget) => void;
}

const draftKey = (target: ReplyTarget): string =>
  target.to === 'thread' ? 'thread' : `${target.to} ${target.reply.id}`;

/**
 * A dialog, not a field on the page: on phones a field above the tab bar would end up behind the
 * keyboard.
 */
export function ReplyDialog({
  thread,
  isPublic,
  target,
  onClose,
  onSaved
}: ReplyDialogProps): ReactElement {
  const t = usePageT();
  const text = t.forum;
  // Kept when the dialog is closed by accident: a tap beside it is enough.
  const [drafts, setDrafts] = useState<Partial<Record<string, string>>>({});
  const setDraft = (of: ReplyTarget, body: string | undefined) =>
    setDrafts(current => ({ ...current, [draftKey(of)]: body }));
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
          key={draftKey(target)}
          thread={thread}
          isPublic={isPublic}
          target={target}
          body={drafts[draftKey(target)] ?? (target.to === 'edit' ? target.reply.body : '')}
          onChange={body => setDraft(target, body)}
          onSaved={() => {
            setDraft(target, undefined);
            onSaved(target);
          }}
        />
      )}
    </Dialog>
  );
}
