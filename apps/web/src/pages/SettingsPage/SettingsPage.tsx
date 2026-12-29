import type { ReactElement } from 'react';
import { AccountFrame } from '../../components/AccountFrame/AccountFrame';
import { usePageMeta } from '../../hooks/usePageMeta';
import { usePageT } from '../../i18n/pages';
import { isRestricted } from '../../lib/accountRestriction';
import { AlertsSettings } from './AlertsSettings';
import { AvatarPicker } from './AvatarPicker';
import { DeleteAccount } from './DeleteAccount';
import { NewsletterSettings } from './NewsletterSettings';
import { PresenceSettings } from './PresenceSettings';
import { SignInCard } from './SignInCard';
import { SyncSettings } from './SyncSettings';
import { VisibilitySettings } from './VisibilitySettings';

export default function SettingsPage(): ReactElement {
  const text = usePageT().account.settings;
  usePageMeta(text.meta.title, text.meta.description, { noIndex: true });

  return (
    <AccountFrame title={text.title} lead={text.lead}>
      {account => (
        <>
          <AvatarPicker key={`${account.id}-avatar`} account={account} />
          <AlertsSettings
            key={`${account.id}-alerts`}
            me={account.id}
            canEdit={!isRestricted(account.access)}
          />
          <SyncSettings
            key={`${account.id}-sync`}
            me={account.id}
            canTurnOn={!isRestricted(account.access)}
          />
          <VisibilitySettings key={`${account.id}-visibility`} account={account} />
          {!isRestricted(account.access) && (
            <PresenceSettings key={`${account.id}-presence`} account={account} />
          )}
          <NewsletterSettings
            key={`${account.id}-newsletter`}
            me={account.id}
            canAgree={!isRestricted(account.access)}
          />
          <SignInCard email={account.email} />
          {/* The server refuses it too while the account is suspended or blocked. */}
          {!isRestricted(account.access) && <DeleteAccount />}
        </>
      )}
    </AccountFrame>
  );
}
