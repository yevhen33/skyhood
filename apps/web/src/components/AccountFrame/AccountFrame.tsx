import type { ReactElement, ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Button, CARD, classNames, FOCUS_RING, TEXT_LINK } from '@skyhood/ui';
import { ACCOUNT_PATH, type SignedIn } from '../../api/account';
import { FRIENDS_PATH } from '../../api/people';
import { useAccount, useSignIn } from '../../hooks/useAccount';
import { useLanguage } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { ErrorState } from '../ErrorState/ErrorState';
import { Notice } from '../Notice/Notice';
import { TextPage } from '../TextPage/TextPage';

function SignIn({ signInFailed }: { signInFailed: boolean }): ReactElement {
  const text = usePageT().account;
  const signIn = useSignIn();
  // An invite link has to survive the trip to Google.
  const { pathname, search } = useLocation();
  // After a success the browser is already on its way to Google.
  const isLeaving = signIn.isPending || signIn.isSuccess;
  return (
    <section className={classNames(CARD, 'grid justify-items-start gap-4 p-5 md:p-8')}>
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
      <p role="status" className="text-sm text-danger empty:hidden">
        {!isLeaving && (signIn.isError || signInFailed) && text.signInFailed}
      </p>
    </section>
  );
}

function StatusNotice({ access }: Pick<SignedIn, 'access'>): ReactElement | null {
  const text = usePageT().account;
  const language = useLanguage();
  if (access.status === 'banned') {
    return <Notice icon="cloud" title={text.bannedTitle} text={text.inactiveText} />;
  }
  const until = access.suspended_until ? new Date(access.suspended_until) : null;
  if (!until || until <= new Date()) return null;
  const date = until.toLocaleString(language, { dateStyle: 'long', timeStyle: 'short' });
  return <Notice icon="cloud" title={text.suspendedTitle(date)} text={text.inactiveText} />;
}

function AccountNav(): ReactElement {
  const text = usePageT().account;
  const links = [
    { to: ACCOUNT_PATH, label: text.profileTitle },
    { to: FRIENDS_PATH, label: text.friendsTitle }
  ];
  return (
    <nav aria-label={text.title}>
      <ul className="flex gap-6">
        {links.map(link => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              end
              className={classNames(
                'flex min-h-11 items-center rounded-sm text-text-secondary hover:text-text aria-[current=page]:font-medium aria-[current=page]:text-text aria-[current=page]:underline aria-[current=page]:underline-offset-8',
                FOCUS_RING
              )}>
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

interface AccountFrameProps {
  title: string;
  lead: string;
  children: (account: SignedIn) => ReactNode;
}

/** The frame of the account pages: they all need a signed-in person, and offer to sign in. */
export function AccountFrame({ title, lead, children }: AccountFrameProps): ReactElement {
  const text = usePageT().account;
  const { data: account, isPending, isError, refetch } = useAccount();

  return (
    <TextPage title={title} lead={lead}>
      {account?.signedIn && (
        <div className="grid max-w-170 grid-cols-1 gap-6">
          <AccountNav />
          <StatusNotice access={account.access} />
          {children(account)}
        </div>
      )}
      {account && !account.signedIn && <SignIn signInFailed={account.signInFailed} />}
      {isPending && (
        <p role="status" className="text-text-muted">
          {text.loading}
        </p>
      )}
      {isError && !account && <ErrorState message={text.failed} onRetry={() => void refetch()} />}
    </TextPage>
  );
}
