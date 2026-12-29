import type { ReactElement } from 'react';
import { CARD, classNames } from '@skyhood/ui';
import { usePageT } from '../../i18n/pages';

interface SignInCardProps {
  email: string;
}

/** The address the person signs in with. */
export function SignInCard({ email }: SignInCardProps): ReactElement {
  const text = usePageT().account;
  return (
    <section aria-labelledby="sign-in-title" className={classNames(CARD, 'grid gap-4 p-5 md:p-8')}>
      <h2 id="sign-in-title" className="text-lg font-medium">
        {text.signInTitle}
      </h2>
      <div className="grid gap-1">
        <p className="wrap-anywhere">{email}</p>
        <p className="text-sm text-text-secondary">{text.emailNote}</p>
      </div>
    </section>
  );
}
