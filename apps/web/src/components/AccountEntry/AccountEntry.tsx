import { lazy, Suspense, type ReactElement, type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Link } from 'react-router';
import { Avatar, CARD, classNames, FOCUS_RING } from '@skyhood/ui';
import { prefetchRoute } from '../../app/routeModules';
import { useSignedInWhenIdle } from '../../hooks/useSignedInWhenIdle';
import { useT } from '../../i18n';
import { Icon } from '../Icon/Icon';

const SignedInProfile = lazy(() => import('./SignedInProfile'));

export interface EntryProfile {
  avatar: string | null;
  name: string;
}

interface WithProfileProps {
  children: (profile: EntryProfile | null) => ReactNode;
}

/** Shows the signed-out look until the profile is there, and also when it can't be loaded. */
function WithProfile({ children }: WithProfileProps): ReactElement {
  const isReady = useSignedInWhenIdle();
  const signedOut = <>{children(null)}</>;
  if (!isReady) return signedOut;
  return (
    <ErrorBoundary fallback={signedOut}>
      <Suspense fallback={signedOut}>
        <SignedInProfile>{children}</SignedInProfile>
      </Suspense>
    </ErrorBoundary>
  );
}

const PREFETCH = {
  onPointerEnter: () => prefetchRoute('/account'),
  onFocus: () => prefetchRoute('/account')
};

/** The way to the account in the header, on desktop. */
export function AccountButton(): ReactElement {
  const t = useT();
  return (
    <WithProfile>
      {profile => {
        const label = profile ? t.accountEntry.open(profile.name) : t.accountEntry.signIn;
        return (
          <Link
            to="/account"
            aria-label={label}
            title={label}
            className={classNames(
              'inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-card text-text transition-colors hover:bg-sunken active:border-text',
              FOCUS_RING
            )}
            {...PREFETCH}>
            {profile ? (
              <Avatar value={profile.avatar} name={profile.name} />
            ) : (
              <Icon name="user" size={18} />
            )}
          </Link>
        );
      }}
    </WithProfile>
  );
}

interface AccountRowProps {
  onNavigate: () => void;
}

/** The way to the account on phones: the first row of the settings, as the header has no room. */
export function AccountRow({ onNavigate }: AccountRowProps): ReactElement {
  const t = useT();
  return (
    <WithProfile>
      {profile => (
        <Link
          to="/account"
          onClick={onNavigate}
          className={classNames(
            CARD,
            'mb-6 flex min-h-16 items-center gap-3 px-4 py-2 text-text transition-colors hover:bg-sunken',
            FOCUS_RING
          )}
          {...PREFETCH}>
          {profile ? (
            <Avatar value={profile.avatar} name={profile.name} />
          ) : (
            <span className="inline-flex size-10 shrink-0 items-center justify-center">
              <Icon name="user" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">
              {profile?.name ?? t.accountEntry.signIn}
            </span>
            <span className="block text-sm text-text-secondary">
              {profile ? t.accountEntry.signedInHint : t.accountEntry.signedOutHint}
            </span>
          </span>
          <Icon name="chevron" size={16} className="shrink-0 text-text-muted" />
        </Link>
      )}
    </WithProfile>
  );
}
