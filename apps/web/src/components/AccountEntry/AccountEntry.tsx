import { lazy, Suspense, useState, type ReactElement } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Link } from 'react-router';
import { classNames, FOCUS_RING, ICON_BUTTON } from '@skyhood/ui';
import { prefetchRoute } from '../../app/routeModules';
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { useSignedInWhenIdle } from '../../hooks/useSignedInWhenIdle';
import { useT } from '../../i18n';
import { hasStoredSession } from '../../lib/accounts';
import { Icon } from '../Icon/Icon';

const SignedInProfile = lazy(() => import('./SignedInProfile'));

export interface EntryProfile {
  name: string;
  /** What the link is called, with the initials that are seen on it. */
  label: string;
  /** The avatar, ready to show: its drawings come with the profile, so guests don't load them. */
  picture: Record<'sm' | 'md', ReactElement>;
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

/** The way to the account in the header: an outlined circle on desktop, a plain icon on phones. */
export function AccountButton(): ReactElement {
  const t = useT().accountEntry;
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const { profile, loader } = useEntry();
  const label = profile ? t.open(profile.name) : profile === null ? t.signIn : t.title;
  return (
    <>
      <Link
        to="/account"
        aria-label={profile?.label ?? label}
        title={label}
        className={
          isDesktop
            ? classNames(
                'inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-card text-text transition-colors hover:bg-sunken active:border-text',
                FOCUS_RING
              )
            : ICON_BUTTON
        }
        onPointerEnter={() => prefetchRoute('/account')}
        onFocus={() => prefetchRoute('/account')}>
        {profile ? (
          profile.picture[isDesktop ? 'md' : 'sm']
        ) : (
          <Icon name="user" size={isDesktop ? 18 : undefined} />
        )}
      </Link>
      {loader}
    </>
  );
}
