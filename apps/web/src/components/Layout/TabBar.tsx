import { useLayoutEffect, type ReactElement, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { classNames, FOCUS_RING } from '@skyhood/ui';
import { prefetchRoute } from '../../app/routeModules';
import { FORUM_PATH } from '../../config/forumPaths';
import { useKeyboardOpen } from '../../hooks/useKeyboardOpen';
import { useT } from '../../i18n';
import { hasAccountEntry, isForumEnabled } from '../../lib/accounts';
import { useEntry } from '../AccountEntry/useEntry';
import { Icon } from '../Icon/Icon';
import { FROM_THE_TOP } from './fromTheTop';

interface TabProps {
  to: string;
  /** The beginning of the other addresses that belong to it. */
  section: string;
  label: string;
  icon: ReactNode;
}

function Tab({ to, section, label, icon }: TabProps): ReactElement {
  const { pathname } = useLocation();
  const isPage = pathname === to;
  const isActive = isPage || pathname.startsWith(`${section}/`);
  return (
    <li className="flex-1">
      <Link
        to={to}
        state={FROM_THE_TOP}
        aria-current={isPage ? 'page' : isActive || undefined}
        className={classNames(
          'flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs',
          isActive ? 'font-medium text-accent' : 'text-text-secondary',
          FOCUS_RING
        )}
        onPointerEnter={() => prefetchRoute(to)}>
        <span aria-hidden="true" className="flex h-6 items-center">
          {icon}
        </span>
        {label}
      </Link>
    </li>
  );
}

function ProfileTab(): ReactElement {
  const { nav } = useT().layout;
  const { profile, loader } = useEntry();
  return (
    <>
      <Tab
        to="/account"
        section="/account"
        label={nav.profile}
        // The avatar is made for the header.
        icon={
          profile ? <span style={{ scale: 0.8 }}>{profile.picture}</span> : <Icon name="user" />
        }
      />
      {loader}
    </>
  );
}

/** Phones: the main sections, always in reach of the thumb. Wider screens have them in the header. */
export function TabBar(): ReactElement {
  const t = useT();
  const { nav } = t.layout;
  const isKeyboardOpen = useKeyboardOpen();

  // What gets the focus, or is scrolled to, must not end up under the bar.
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    style.scrollPaddingBottom = 'calc(4rem + env(safe-area-inset-bottom))';
    return () => {
      style.scrollPaddingBottom = '';
    };
  }, []);

  return (
    <nav
      aria-label={t.layout.mainNav}
      // The layout makes room for it under the footer.
      data-tab-bar
      // Some phones lift it above the keyboard, over the field. Its room stays, so nothing jumps.
      style={isKeyboardOpen ? { visibility: 'hidden' } : undefined}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] font-sans">
      <ul className="flex">
        <Tab to="/" section="/search" label={nav.home} icon={<Icon name="cloud" />} />
        <Tab to="/news" section="/news" label={nav.news} icon={<Icon name="news" />} />
        {isForumEnabled() && (
          <Tab to={FORUM_PATH} section={FORUM_PATH} label={nav.forum} icon={<Icon name="chat" />} />
        )}
        {hasAccountEntry() && <ProfileTab />}
      </ul>
    </nav>
  );
}
