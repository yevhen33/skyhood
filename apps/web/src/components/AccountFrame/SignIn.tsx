import type { ReactElement } from 'react';
import { Link, useLocation } from 'react-router';
import { Button, TEXT_LINK } from '@skyhood/ui';
import { useSignIn } from '../../hooks/useAccount';
import { usePageT } from '../../i18n/pages';
import { isPushEnabled } from '../../lib/push';

interface SignInProps {
  signInFailed: boolean;
}

/** What an account is for, the documents, and the way to Google and back to this page. */
export function SignIn({ signInFailed }: SignInProps): ReactElement {
  const text = usePageT().account;
  const signIn = useSignIn();
  // An invite link has to survive the trip to Google.
  const { pathname, search } = useLocation();
  // After a success the browser is already on its way to Google.
  const isLeaving = signIn.isPending || signIn.isSuccess;
  return (
    <div className="grid justify-items-start gap-4">
      {isPushEnabled() && <p>{text.alerts.benefit}</p>}
      <p className="text-text-secondary">
        {text.signInText}{' '}
        <Link to="/privacy" className={TEXT_LINK}>
          {text.privacyLink}
        </Link>
      </p>
      <p className="text-text-secondary">
        {text.termsBefore}
        <Link to="/terms" className={TEXT_LINK}>
          {text.termsLink}
        </Link>
        {text.termsAfter}
      </p>
      <Button disabled={isLeaving} onClick={() => signIn.mutate(pathname + search)}>
        {text.signIn}
      </Button>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {!isLeaving && (signIn.isError || signInFailed) && text.signInFailed}
      </p>
    </div>
  );
}
