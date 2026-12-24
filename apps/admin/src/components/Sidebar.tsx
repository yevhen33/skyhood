'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useOptimistic, useTransition, type ReactElement } from 'react';
import {
  Avatar,
  Button,
  classNames,
  FOCUS_RING,
  Popover,
  SegmentedControl,
  Wordmark
} from '@skyhood/ui';
import { setTheme, signOut } from '@/app/actions';
import type { Messages } from '@/i18n/en';
import type { StaffMember } from '@/lib/staff';
import { THEMES, type Theme } from '@/lib/theme';
import { AdminTag } from './AdminTag';
import { Icon, type IconName } from './Icon';

const SECTIONS = [
  { href: '/', key: 'overview' },
  { href: '/reports', key: 'reports' },
  { href: '/users', key: 'users' },
  { href: '/news', key: 'news' },
  { href: '/messages', key: 'messages' },
  { href: '/log', key: 'log' }
] as const satisfies readonly { href: string; key: IconName }[];

/** Only strings: a client component can't receive the message functions. */
export type SidebarText = Pick<
  Messages,
  'sections' | 'nav' | 'roles' | 'withSecondFactor' | 'signOut' | 'theme' | 'accountMenu'
> & { badges: Partial<Record<'reports' | 'messages', string>> };

interface SidebarProps {
  text: SidebarText;
  staff: StaffMember;
  /** New items per section, for the badges. */
  counts: Partial<Record<'reports' | 'messages', number>>;
  theme: Theme;
}

const isCurrent = (path: string, href: string): boolean =>
  href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);

/**
 * A left rail at every width. Wide screens show icon and label; narrow ones collapse to icons, with
 * the label on hover or focus. The list scrolls on its own, so the person below stays at the foot of
 * the screen even when it is short.
 */
export function Sidebar({ text, staff, counts, theme }: SidebarProps): ReactElement {
  const path = usePathname();
  return (
    <aside className="sticky top-0 flex h-dvh flex-col gap-4 border-r border-border bg-card px-1.5 py-4 lg:gap-6 lg:px-3 lg:py-6">
      <Link
        href="/"
        aria-label="Skyhood Admin"
        className={classNames(
          'flex items-center justify-center rounded-sm text-text lg:justify-start lg:gap-2 lg:px-2',
          FOCUS_RING
        )}>
        <span className="flex size-8 items-center justify-center rounded-md bg-accent text-sm font-semibold text-on-primary lg:hidden">
          S
        </span>
        <span className="hidden items-center gap-2 lg:flex">
          <Wordmark label="Skyhood" />
          <AdminTag />
        </span>
      </Link>

      <nav aria-label={text.sections} className="min-h-0 flex-1 overflow-y-auto">
        <ul className="grid gap-1">
          {SECTIONS.filter(section => section.key !== 'messages' || staff.role === 'admin').map(
            section => {
              const counted = section.key === 'reports' || section.key === 'messages';
              const count = counted ? (counts[section.key] ?? 0) : 0;
              const badge = counted ? text.badges[section.key] : undefined;
              return (
                <li key={section.href}>
                  <Link
                    href={section.href}
                    aria-current={isCurrent(path, section.href) ? 'page' : undefined}
                    // The browser shows the name on hover while the rail is collapsed; the label
                    // below is the accessible name at every width.
                    title={text.nav[section.key]}
                    className={classNames(
                      'flex min-h-11 items-center justify-center gap-3 rounded-md text-sm text-text-secondary transition-colors hover:bg-sunken hover:text-text aria-[current=page]:bg-sunken aria-[current=page]:font-medium aria-[current=page]:text-text lg:justify-start lg:px-3',
                      FOCUS_RING
                    )}>
                    <span className="relative">
                      <Icon name={section.key} />
                      {count > 0 && (
                        // A dot while the label and its number are hidden on the collapsed rail.
                        <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-accent lg:hidden" />
                      )}
                    </span>
                    <span className="sr-only lg:not-sr-only">{text.nav[section.key]}</span>
                    {count > 0 && <span className="sr-only">{badge}</span>}
                    {count > 0 && (
                      <span
                        aria-hidden="true"
                        className="ml-auto hidden min-w-5 rounded-full bg-accent px-1.5 text-center text-xs text-on-primary lg:block">
                        {count}
                      </span>
                    )}
                  </Link>
                </li>
              );
            }
          )}
        </ul>
      </nav>

      <div className="flex items-center gap-3 border-t border-border pt-3 max-lg:flex-col max-lg:gap-2 lg:pt-4">
        <Avatar value={staff.avatar} name={staff.name} />
        <p className="grid min-w-0 flex-1 text-sm max-lg:hidden">
          <span className="truncate font-medium">{staff.name}</span>
          <span className="text-xs text-text-secondary">
            {text.roles[staff.role]} · {text.withSecondFactor}
          </span>
        </p>
        <AccountMenu text={text} theme={theme} />
      </div>
    </aside>
  );
}

/** Theme and sign-out, tucked behind an icon so the person's block stays simple. */
function AccountMenu({
  text,
  theme
}: {
  text: Pick<SidebarText, 'accountMenu' | 'theme' | 'signOut'>;
  theme: Theme;
}): ReactElement {
  const [isSaving, startSaving] = useTransition();
  // The choice shows at once; the server sets the cookie and the page's theme behind it.
  const [shownTheme, showTheme] = useOptimistic(theme);
  return (
    <Popover variant="icon" placement="up" label={text.accountMenu} trigger={<Icon name="menu" />}>
      <div className="grid gap-4" aria-busy={isSaving || undefined}>
        <SegmentedControl
          legend={text.theme.legend}
          options={THEMES.map(value => ({ value, label: text.theme[value] }))}
          value={shownTheme}
          onChange={value =>
            startSaving(async () => {
              showTheme(value);
              await setTheme(value);
            })
          }
        />
        <form action={signOut}>
          <Button type="submit" variant="secondary" className="w-full">
            {text.signOut}
          </Button>
        </form>
      </div>
    </Popover>
  );
}
