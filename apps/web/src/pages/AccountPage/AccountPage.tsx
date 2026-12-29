import type { ReactElement } from 'react';
import { AccountFrame } from '../../components/AccountFrame/AccountFrame';
import { usePageMeta } from '../../hooks/usePageMeta';
import { usePageT } from '../../i18n/pages';
import { isRestricted } from '../../lib/accountRestriction';
import { isPushEnabled } from '../../lib/push';
import { AlertsSync } from './AlertsSync';
import { InviteLink } from './InviteLink';
import { ProfileForm } from './ProfileForm';

export default function AccountPage(): ReactElement {
  const text = usePageT().account;
  usePageMeta(text.meta.title, text.meta.description, { noIndex: true });

  return (
    <AccountFrame title={text.title} lead={text.lead}>
      {account => (
        <>
          {isPushEnabled() && !isRestricted(account.access) && (
            <AlertsSync key={`${account.id}-alerts`} me={account.id} />
          )}
          <ProfileForm key={account.id} account={account} />
          <InviteLink
            key={`${account.id}-${account.profile.username}`}
            username={account.profile.username}
          />
        </>
      )}
    </AccountFrame>
  );
}
