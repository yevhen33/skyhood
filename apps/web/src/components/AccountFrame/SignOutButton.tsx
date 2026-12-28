import { useState, type ReactElement } from 'react';
import { Button, Dialog, IconButton } from '@skyhood/ui';
import { useSignOut } from '../../hooks/useAccount';
import { usePageT } from '../../i18n/pages';
import { Icon } from '../Icon/Icon';

/** Asks first: one tap is easy to make by accident, and it also ends the weather warnings here. */
export function SignOutButton(): ReactElement {
  const text = usePageT().account;
  const signOut = useSignOut();
  const [isConfirming, setIsConfirming] = useState(false);
  return (
    <>
      <IconButton label={text.signOut} onClick={() => setIsConfirming(true)}>
        <Icon name="sign-out" />
      </IconButton>
      <Dialog
        open={isConfirming}
        onClose={() => setIsConfirming(false)}
        title={text.signOutTitle}
        // Once it has started, it can't be taken back.
        dismissible={!signOut.isPending}
        closeLabel={signOut.isPending ? undefined : text.cancel}>
        <p className="text-text-secondary">{text.signOutText}</p>
        <Button disabled={signOut.isPending} onClick={() => signOut.mutate()}>
          {text.signOut}
        </Button>
        <p role="status" className="text-sm empty:sr-only">
          {signOut.isPending && text.signingOut}
          {signOut.isError && <span className="text-danger">{text.failed}</span>}
        </p>
      </Dialog>
    </>
  );
}
