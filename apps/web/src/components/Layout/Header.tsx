import type { ReactElement } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { classNames, FOCUS_RING, ICON_BUTTON, Wordmark } from '@skyhood/ui';
import { prefetchRoute } from '../../app/routeModules';
import { APP_NAME } from '../../config/pageHead';
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { useT } from '../../i18n';
import { isAccountsEnabled } from '../../lib/accounts';
import { AccountButton } from '../AccountEntry/AccountEntry';
import { Icon } from '../Icon/Icon';
import { SearchBox } from '../SearchBox/SearchBox';
import { SettingsMenu } from '../SettingsMenu/SettingsMenu';

// No Home: the wordmark leads there. News is the one item that stays on phones.
const NAV_ITEMS = [
  { to: '/news', key: 'news', phone: true },
  { to: '/about', key: 'about', phone: false }
] as const;

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return classNames(
    'flex min-h-11 items-center rounded-sm whitespace-nowrap transition-colors hover:text-text',
    isActive ? 'font-medium text-text' : 'text-text-secondary',
    FOCUS_RING
  );
}

export function Header(): ReactElement {
  const t = useT();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  // The search page has the same field, and on phones it takes the whole screen.
  const isSearchPage = useLocation().pathname === '/search';

  return (
    <header
      className={classNames(
        'relative z-10 border-b border-border font-sans text-text',
        // Over the sky of the weather screen.
        'max-md:group-has-data-sky/layout:border-transparent max-md:group-has-data-sky/layout:on-sky',
        isSearchPage && 'max-md:hidden'
      )}>
      <div className="mx-auto flex h-14 max-w-308 items-center justify-between gap-2 px-4 text-sm md:h-16">
        <div className="flex items-center gap-4 md:gap-6 lg:gap-12">
          <Link to="/" className={classNames('rounded-sm', FOCUS_RING)}>
            <Wordmark label={APP_NAME} />
          </Link>
          {/* The narrowest phones have no room for it: there it is in the footer. */}
          <nav aria-label={t.layout.mainNav} className="max-[22.4rem]:hidden">
            <ul className="flex gap-4 lg:gap-8">
              {NAV_ITEMS.map(item => (
                <li key={item.to} className={item.phone ? undefined : 'max-md:hidden'}>
                  <NavLink
                    to={item.to}
                    className={navLinkClass}
                    onPointerEnter={() => prefetchRoute(item.to)}
                    onFocus={() => prefetchRoute(item.to)}>
                    {t.layout.nav[item.key]}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex items-center max-md:-mr-2 md:gap-x-2">
          {isDesktop
            ? !isSearchPage && <SearchBox variant="popover" />
            : !isSearchPage && (
                <Link to="/search" aria-label={t.search.open} className={ICON_BUTTON}>
                  <Icon name="search" />
                </Link>
              )}
          <SettingsMenu />
          {isAccountsEnabled() && <AccountButton />}
        </div>
      </div>
    </header>
  );
}
