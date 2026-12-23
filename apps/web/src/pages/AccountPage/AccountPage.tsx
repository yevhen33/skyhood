import type { ReactElement } from 'react';
import { AccountFrame } from '../../components/AccountFrame/AccountFrame';
import { usePageMeta } from '../../hooks/usePageMeta';
import { usePageT } from '../../i18n/pages';
import { isRestricted } from '../../lib/accountRestriction';
import { AccountActions } from './AccountActions';
import { AlertsSettings } from './AlertsSettings';
import { AvatarPicker } from './AvatarPicker';
import { PresenceSettings } from './PresenceSettings';
import { ProfileForm } from './ProfileForm';

export default function AccountPage(): ReactElement {
  const text = usePageT().account;
  usePageMeta(text.meta.title, text.meta.description, { noIndex: true });

  return (
    <AccountFrame title={text.title} lead={text.lead}>
      {account => (
        <>
          <ProfileForm key={account.id} account={account} />
          <AvatarPicker key={`${account.id}-avatar`} account={account} />
          <AlertsSettings
            key={`${account.id}-alerts`}
            me={account.id}
            canEdit={!isRestricted(account.access)}
          />
          {!isRestricted(account.access) && (
            <PresenceSettings key={`${account.id}-presence`} account={account} />
          )}
          <AccountActions email={account.email} canDelete={!isRestricted(account.access)} />
        </>
      )}
    </AccountFrame>
  );
}
