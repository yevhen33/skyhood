import type { ReactElement } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { classNames, FOCUS_RING, ICON_BUTTON } from '@skyhood/ui';
import { prefetchRoute } from '../../app/routeModules';
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { useT } from '../../i18n';
import { Icon } from '../Icon/Icon';
import { SearchBox } from '../SearchBox/SearchBox';
import { SettingsMenu } from '../SettingsMenu/SettingsMenu';
import { Wordmark } from '../Wordmark/Wordmark';

const NAV_ITEMS = [
  { to: '/', key: 'home' },
  { to: '/news', key: 'news' },
  { to: '/about', key: 'about' }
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
      <div className="mx-auto flex h-14 max-w-308 items-center justify-between gap-4 px-4 text-sm md:h-16">
        <div className="flex items-center gap-6 lg:gap-12">
          <Link to="/" className={classNames('rounded-sm', FOCUS_RING)}>
            <Wordmark />
          </Link>
          <nav aria-label={t.layout.mainNav} className="max-md:hidden">
            <ul className="flex gap-4 lg:gap-8">
              {NAV_ITEMS.map(item => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={navLinkClass}
                    end={item.to === '/'}
                    onPointerEnter={() => prefetchRoute(item.to)}
                    onFocus={() => prefetchRoute(item.to)}>
                    {t.layout.nav[item.key]}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex items-center gap-2 max-md:-mr-2">
          {isDesktop
            ? !isSearchPage && <SearchBox variant="popover" />
            : !isSearchPage && (
                <Link to="/search" aria-label={t.search.open} className={ICON_BUTTON}>
                  <Icon name="search" />
                </Link>
              )}
          <SettingsMenu />
        </div>
      </div>
    </header>
  );
}
