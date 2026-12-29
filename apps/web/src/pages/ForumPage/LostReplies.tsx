import type { ReactElement } from 'react';
import { Card } from '@skyhood/ui';
import { useLostReplies } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';
import { AuthorLine } from './AuthorLine';
import { ContentMenu } from './ContentMenu';
import { ForumText } from './ForumText';

/** Others may still read them, so there has to be a way to delete them. */
export function LostReplies({ me }: { me: string }): ReactElement | null {
  const text = usePageT().forum;
  const { data: replies } = useLostReplies();
  if (!replies || replies.length === 0) return null;
  return (
    <Card title={text.lostTitle}>
      <ul className="grid divide-y divide-border">
        {replies.map(reply => (
          <li key={reply.id} className="py-4">
            <AuthorLine content={reply}>
              <ContentMenu me={me} kind="reply" content={reply} />
            </AuthorLine>
            <ForumText text={reply.body} className="mt-2" />
          </li>
        ))}
      </ul>
    </Card>
  );
}
