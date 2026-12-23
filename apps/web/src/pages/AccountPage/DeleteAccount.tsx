import { useState, type ReactElement } from 'react';
import { Button, Dialog } from '@skyhood/ui';
import { AccountError } from '../../api/account';
import { useDeleteAccount } from '../../hooks/useAccount';
import type { PageMessages } from '../../i18n';
import { usePageT } from '../../i18n/pages';

function deletionError(error: Error, text: PageMessages['account']): string {
  const code = error instanceof AccountError ? error.code : 'failed';
  if (code === 'notActive') return text.deleteRestricted;
  return code === 'reported' ? text.deleteReported : text.failed;
}

/** The last card of the page, framed in red. Nothing is deleted before the warning is confirmed. */
export function DeleteAccount(): ReactElement {
  const text = usePageT().account;
  const remove = useDeleteAccount();
  const [isConfirming, setIsConfirming] = useState(false);

  return (
    <section
      aria-labelledby="delete-title"
      className="grid gap-4 rounded-lg border border-danger bg-card p-5 font-sans text-text md:p-8">
      <div className="grid gap-1">
        <h2 id="delete-title" className="text-lg font-medium text-danger">
          {text.deleteZone}
        </h2>
        <p className="text-sm text-text-secondary">{text.deleteWhat}</p>
      </div>
      <Button
        variant="secondary"
        className="justify-self-stretch sm:justify-self-start"
        onClick={() => setIsConfirming(true)}>
        {text.delete}
      </Button>

      <Dialog
        open={isConfirming}
        onClose={() => setIsConfirming(false)}
        title={text.deleteTitle}
        closeLabel={text.cancel}>
        <p className="text-text-secondary">{text.deleteText}</p>
        <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
          {text.deleteConfirm}
        </Button>
        <p role="status" className="text-sm empty:sr-only">
          {remove.isPending && text.deleting}
          {remove.isError && (
            <span className="text-danger">{deletionError(remove.error, text)}</span>
          )}
        </p>
      </Dialog>
    </section>
  );
}
