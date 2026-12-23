import { lazy, Suspense, useState, type ReactElement } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Link } from 'react-router';
import { Avatar, CARD, classNames, FOCUS_RING } from '@skyhood/ui';
import { prefetchRoute } from '../../app/routeModules';
import { useSignedInWhenIdle } from '../../hooks/useSignedInWhenIdle';
import { useT } from '../../i18n';
import { hasStoredSession } from '../../lib/accounts';
import { isPushEnabled } from '../../lib/push';
import { Icon } from '../Icon/Icon';

const SignedInProfile = lazy(() => import('./SignedInProfile'));

export interface EntryProfile {
  avatar: string | null;
  name: string;
}

interface Entry {
  /** Null for guests, undefined while a stored session has no profile yet, or it can't be loaded. */
  profile: EntryProfile | null | undefined;
  /** Goes next to the link, so that the link itself is never replaced and keeps the focus. */
  loader: ReactElement | null;
}

function useEntry(): Entry {
  const isReady = useSignedInWhenIdle();
  const [profile, setProfile] = useState<EntryProfile | null>();
  return {
    profile: profile === undefined && !hasStoredSession() ? null : profile,
    loader: isReady ? (
      <ErrorBoundary fallback={null}>
        <Suspense fallback={null}>
          <SignedInProfile onChange={setProfile} />
        </Suspense>
      </ErrorBoundary>
    ) : null
  };
}

const PREFETCH = {
  onPointerEnter: () => prefetchRoute('/account'),
  onFocus: () => prefetchRoute('/account')
};

interface PictureProps {
  profile: Entry['profile'];
  iconSize?: number;
}

function Picture({ profile, iconSize }: PictureProps): ReactElement {
  if (profile) return <Avatar value={profile.avatar} name={profile.name} />;
  return (
    <span className="inline-flex size-10 shrink-0 items-center justify-center">
      <Icon name="user" size={iconSize} />
    </span>
  );
}

/** The way to the account in the header, on desktop. */
export function AccountButton(): ReactElement {
  const t = useT().accountEntry;
  const { profile, loader } = useEntry();
  const label = profile ? t.open(profile.name) : profile === null ? t.signIn : t.title;
  return (
    <>
      <Link
        to="/account"
        aria-label={label}
        title={label}
        className={classNames(
          'inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-card text-text transition-colors hover:bg-sunken active:border-text',
          FOCUS_RING
        )}
        {...PREFETCH}>
        <Picture profile={profile} iconSize={18} />
      </Link>
      {loader}
    </>
  );
}

interface AccountRowProps {
  onNavigate: () => void;
}

/** The way to the account on phones: the first row of the settings, as the header has no room. */
export function AccountRow({ onNavigate }: AccountRowProps): ReactElement {
  const t = useT().accountEntry;
  const { profile, loader } = useEntry();
  const guestHint = isPushEnabled() ? t.signedOutHintWithAlerts : t.signedOutHint;
  return (
    <>
      <Link
        to="/account"
        onClick={onNavigate}
        className={classNames(
          CARD,
          'mb-2 flex min-h-16 items-center gap-3 px-4 py-2 text-text transition-colors hover:bg-sunken',
          FOCUS_RING
        )}
        {...PREFETCH}>
        <Picture profile={profile} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {profile ? profile.name : profile === null ? t.signIn : t.title}
          </span>
          <span className="block text-sm text-text-secondary">
            {profile === null ? guestHint : t.signedInHint}
          </span>
        </span>
        <Icon name="chevron" size={16} className="shrink-0 text-text-muted" />
      </Link>
      {loader}
    </>
  );
}
