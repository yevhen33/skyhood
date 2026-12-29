import { useState, type ReactElement, type ReactNode } from 'react';
import { Button, CARD, classNames, Dialog } from '@skyhood/ui';
import type { SignedIn, SignedOut } from '../../api/account';
import { AccountFrame } from '../../components/AccountFrame/AccountFrame';
import { SignIn } from '../../components/AccountFrame/SignIn';
import { useForgetSignInFailure } from '../../hooks/useAccount';
import { usePageT } from '../../i18n/pages';
import { SignInPromptContext, useSignInPrompt } from './signInPrompt';

interface SignInCardProps {
  text: string;
}

/** Where a signed-in person writes. */
export function SignInCard({ text }: SignInCardProps): ReactElement {
  const { guest } = usePageT().forum;
  const askToSignIn = useSignInPrompt();
  return (
    <div className={classNames(CARD, 'flex flex-wrap items-center justify-between gap-3 p-3 pl-5')}>
      <p className="text-text-secondary">{text}</p>
      <Button onClick={() => askToSignIn?.()}>{guest.signIn}</Button>
    </div>
  );
}

interface GuestFrameProps {
  account: SignedOut;
  header: ReactNode;
  children: ReactNode;
}

function GuestFrame({ account, header, children }: GuestFrameProps): ReactElement {
  const t = usePageT();
  // Back from Google without an account: that has to be said.
  const [isAsking, setIsAsking] = useState(account.signInFailed);
  const forgetFailure = useForgetSignInFailure();
  const close = () => {
    setIsAsking(false);
    if (account.signInFailed) forgetFailure();
  };
  return (
    <SignInPromptContext value={() => setIsAsking(true)}>
      <div className="grid grid-cols-1 gap-6 pt-6 pb-12 md:pt-12 lg:pb-16">
        {header}
        {children}
      </div>
      <Dialog
        open={isAsking}
        onClose={close}
        title={t.forum.guest.signIn}
        closeLabel={t.account.cancel}>
        <SignIn signInFailed={account.signInFailed} />
      </Dialog>
    </SignInPromptContext>
  );
}

interface ForumFrameProps {
  header: ReactNode;
  guestHeader?: ReactNode;
  /** `account` is null for a guest. */
  children: (account: SignedIn | null) => ReactNode;
}

/** The forum is a section of the account, and a page of its own for people without one. */
export function ForumFrame({
  header,
  guestHeader = header,
  children
}: ForumFrameProps): ReactElement {
  const text = usePageT().forum;
  return (
    <AccountFrame
      title={text.title}
      lead={text.lead}
      wide
      header={header}
      guest={account => (
        <GuestFrame account={account} header={guestHeader}>
          {children(null)}
        </GuestFrame>
      )}>
      {children}
    </AccountFrame>
  );
}
