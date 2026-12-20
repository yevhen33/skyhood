import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { Button, CARD, classNames, TEXT_LINK } from '@skyhood/ui';
import type { Account, SignedIn } from '../../api/account';
import { ErrorState } from '../../components/ErrorState/ErrorState';
import { Notice } from '../../components/Notice/Notice';
import { TextPage } from '../../components/TextPage/TextPage';
import { useAccount, useSignIn } from '../../hooks/useAccount';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useLanguage } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { AccountActions } from './AccountActions';
import { ProfileForm } from './ProfileForm';

function SignIn({ signInFailed }: { signInFailed: boolean }): ReactElement {
  const text = usePageT().account;
  const signIn = useSignIn();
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
      <Button disabled={isLeaving} onClick={() => signIn.mutate()}>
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

function AccountContent({ account }: { account: Account }): ReactElement {
  if (!account.signedIn) return <SignIn signInFailed={account.signInFailed} />;
  return (
    <div className="grid max-w-170 gap-6">
      <StatusNotice access={account.access} />
      <ProfileForm key={account.id} account={account} />
      <AccountActions email={account.email} />
    </div>
  );
}

export default function AccountPage(): ReactElement {
  const text = usePageT().account;
  usePageMeta(text.meta.title, text.meta.description);
  const account = useAccount();

  return (
    <TextPage title={text.title} lead={text.lead}>
      {account.data && <AccountContent account={account.data} />}
      {account.isPending && (
        <p role="status" className="text-text-muted">
          {text.loading}
        </p>
      )}
      {account.isError && !account.data && (
        <ErrorState message={text.failed} onRetry={() => void account.refetch()} />
      )}
    </TextPage>
  );
}
