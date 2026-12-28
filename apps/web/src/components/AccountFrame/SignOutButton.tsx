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
        closeLabel={text.cancel}>
        <p className="text-text-secondary">{text.signOutText}</p>
        <Button disabled={signOut.isPending} onClick={() => signOut.mutate()}>
          {text.signOut}
        </Button>
        <p role="status" className="text-sm text-danger empty:sr-only">
          {signOut.isError && text.failed}
        </p>
      </Dialog>
    </>
  );
}
