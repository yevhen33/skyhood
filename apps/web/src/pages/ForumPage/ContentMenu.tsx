import { useState, type ReactElement } from 'react';
import { Button, Dialog, Popover } from '@skyhood/ui';
import type { ContentKind } from '../../api/forum';
import { Icon } from '../../components/Icon/Icon';
import { MenuItem } from '../../components/MenuItem/MenuItem';
import { useDeleteContent } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';
import { authorOf, type ForumReply } from '../../lib/forumSchema';
import { personName } from '../../lib/peopleSchema';
import { peopleErrorText } from '../FriendsPage/peopleErrorText';
import { ReportDialog } from '../FriendsPage/ReportDialog';

interface ContentMenuProps {
  me: string;
  kind: ContentKind;
  content: ForumReply | Omit<ForumReply, 'parent_id'>;
  /** Unset where it can't be changed. */
  onEdit?: () => void;
  onDeleted?: () => void;
}

/** One's own words can be changed and deleted, those of others reported. */
export function ContentMenu({
  me,
  kind,
  content,
  onEdit,
  onDeleted
}: ContentMenuProps): ReactElement {
  const t = usePageT();
  const text = t.forum;
  const [open, setOpen] = useState<'delete' | 'report'>();
  const remove = useDeleteContent();
  const author = authorOf(content);
  const close = () => setOpen(undefined);
  return (
    <>
      <Popover
        variant="icon"
        align="end"
        label={text.more(personName(author))}
        trigger={<Icon name="more" />}>
        <ul className="grid">
          {content.mine ? (
            <>
              {onEdit && !content.hidden && (
                <li>
                  <MenuItem label={text.edit} onSelect={onEdit} />
                </li>
              )}
              <li>
                <MenuItem label={text.delete} isDanger onSelect={() => setOpen('delete')} />
              </li>
            </>
          ) : (
            <li>
              <MenuItem
                label={t.friends.actions.report}
                isDanger
                onSelect={() => setOpen('report')}
              />
            </li>
          )}
        </ul>
      </Popover>
      <Dialog
        open={open === 'delete'}
        onClose={close}
        title={text.deleteTitle[kind]}
        closeLabel={t.account.cancel}>
        <p className="text-text-secondary">{text.deleteText[kind]}</p>
        <Button
          variant="danger"
          disabled={remove.isPending}
          onClick={() =>
            remove.mutate(
              { kind, id: content.id },
              {
                onSuccess: () => {
                  close();
                  onDeleted?.();
                }
              }
            )
          }>
          {text.delete}
        </Button>
        <p role="status" className="text-sm text-danger empty:sr-only">
          {remove.isError && peopleErrorText(remove.error, t)}
        </p>
      </Dialog>
      <ReportDialog
        me={me}
        person={open === 'report' ? author : undefined}
        content={{ kind, id: content.id }}
        isBlocked={false}
        onClose={close}
      />
    </>
  );
}
