import type { ReactElement } from 'react';
import { Button, CARD, classNames } from '@skyhood/ui';
import { useSignOut } from '../../hooks/useAccount';
import { useMediaQuery, WIDE_QUERY } from '../../hooks/useMediaQuery';
import { usePageT } from '../../i18n/pages';

interface AccountActionsProps {
  email: string;
}

/** The address the person signs in with, and signing out. */
export function AccountActions({ email }: AccountActionsProps): ReactElement {
  const text = usePageT().account;
  const signOut = useSignOut();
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
      {/* Wide screens have it in the sidebar, under the person's name. */}
      {!isWide && (
        <Button
          variant="secondary"
          className="justify-self-stretch sm:justify-self-start"
          disabled={signOut.isPending}
          onClick={() => signOut.mutate()}>
          {text.signOut}
        </Button>
      )}
      <p role="status" className="text-sm text-danger empty:sr-only">
        {signOut.isError && text.failed}
      </p>
    </section>
  );
}
