import { useMutation } from '@tanstack/react-query';
import { useState, type ReactElement } from 'react';
import { Link, useLocation } from 'react-router';
import { Button, TEXT_LINK } from '@skyhood/ui';
import { unsubscribe } from '../../api/unsubscribe';
import { TextPage } from '../../components/TextPage/TextPage';
import { usePageMeta } from '../../hooks/usePageMeta';
import { usePageT } from '../../i18n/pages';

const TOKEN = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

/**
 * Where the link in an email with news leads (#337). The token is after the "#", so it's in no log of
 * the hosting. A button, because mail apps open links by themselves to check them.
 */
export default function UnsubscribePage(): ReactElement {
  const text = usePageT().unsubscribe;
  usePageMeta(text.meta.title, text.meta.description, { noIndex: true });
  const { hash } = useLocation();
  // Kept from the start: "Skip to content" puts its own target after the "#".
  const [token] = useState(() => (TOKEN.test(hash.slice(1)) ? hash.slice(1) : ''));
  const leave = useMutation({ mutationFn: () => unsubscribe(token) });

  return (
    <TextPage title={text.title} lead={token ? text.lead : text.noToken}>
      <div className="grid justify-items-start gap-4">
        {token && !leave.isSuccess && (
          <Button disabled={leave.isPending} onClick={() => leave.mutate()}>
            {text.confirm}
          </Button>
        )}
        <p role="status" className="empty:sr-only">
          {leave.isSuccess && text.done}
          {leave.isError && <span className="text-danger">{text.failed}</span>}
        </p>
        <Link to="/account/settings" className={TEXT_LINK}>
          {text.accountLink}
        </Link>
      </div>
    </TextPage>
  );
}
