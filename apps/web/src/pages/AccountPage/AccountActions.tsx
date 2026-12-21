import { useState, type ReactElement } from 'react';
import { Button, CARD, classNames, Dialog } from '@skyhood/ui';
import { useDeleteAccount, useSignOut } from '../../hooks/useAccount';
import { useMediaQuery, WIDE_QUERY } from '../../hooks/useMediaQuery';
import { usePageT } from '../../i18n/pages';

/** Signing out and, after a confirmation, deleting the account. */
export function AccountActions({ email }: { email: string }): ReactElement {
  const text = usePageT().account;
  const signOut = useSignOut();
  const remove = useDeleteAccount();
  const [isConfirming, setIsConfirming] = useState(false);
  const isWide = useMediaQuery(WIDE_QUERY);

  return (
    <section aria-labelledby="sign-in-title" className={classNames(CARD, 'grid gap-4 p-5 md:p-8')}>
      <h2 id="sign-in-title" className="text-lg font-medium">
        {text.signInTitle}
      </h2>
      <div className="grid gap-1">
        <p className="wrap-anywhere">{email}</p>
        <p className="text-sm text-text-secondary">{text.emailNote}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        {/* Wide screens have it in the sidebar, under the person's name. */}
        {!isWide && (
          <Button variant="secondary" disabled={signOut.isPending} onClick={() => signOut.mutate()}>
            {text.signOut}
          </Button>
        )}
        <Button variant="text" onClick={() => setIsConfirming(true)}>
          {text.delete}
        </Button>
      </div>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {signOut.isError && text.failed}
      </p>

      <Dialog
        open={isConfirming}
        onClose={() => setIsConfirming(false)}
        title={text.deleteTitle}
        closeLabel={text.cancel}>
        <p className="text-text-secondary">{text.deleteText}</p>
        <Button disabled={remove.isPending} onClick={() => remove.mutate()}>
          {text.deleteConfirm}
        </Button>
        <p role="status" className="text-sm empty:sr-only">
          {remove.isPending && text.deleting}
          {remove.isError && <span className="text-danger">{text.failed}</span>}
        </p>
      </Dialog>
    </section>
  );
}
