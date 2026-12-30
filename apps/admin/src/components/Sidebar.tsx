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
  Wordmark,
  labelWithInitials
} from '@skyhood/ui';
import { setTheme, signOut } from '@/app/actions';
import type { Messages } from '@/i18n/en';
import type { MenuCounts } from '@/lib/menuCounts';
import type { StaffMember } from '@/lib/staff';
import { THEMES, type Theme } from '@/lib/theme';
import { AdminTag } from './AdminTag';
import { Icon, type IconName } from './Icon';
import { useMenuCounts } from './useMenuCounts';

const SECTIONS = [
  { href: '/', key: 'overview' },
  { href: '/reports', key: 'reports' },
  { href: '/sections', key: 'sections' },
  { href: '/users', key: 'users' },
  { href: '/news', key: 'news' },
  { href: '/news-sections', key: 'newsSections' },
  { href: '/messages', key: 'messages' },
  { href: '/newsletter', key: 'newsletter' },
  { href: '/log', key: 'log' }
] as const satisfies readonly { href: string; key: IconName }[];

/** Only strings: a client component can't receive the message functions. */
export type SidebarText = Pick<
  Messages,
  'sections' | 'nav' | 'roles' | 'withSecondFactor' | 'signOut' | 'theme' | 'accountMenu'
>;

interface SidebarProps {
  text: SidebarText;
  staff: StaffMember;
  /** New items per section, for the badges. */
  counts: MenuCounts;
  theme: Theme;
}

const ADMIN_SECTIONS: readonly IconName[] = ['sections', 'newsSections', 'messages', 'newsletter'];
const COUNTED_SECTIONS = ['reports', 'sections', 'messages'] as const;

const isCurrent = (path: string, href: string): boolean =>
  href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);

/**
 * A left rail at every width. Wide screens show icon and label; narrow ones collapse to icons, with
 * the label on hover or focus. The list scrolls on its own, so the person below stays at the foot of
 * the screen even when it is short.
 */
export function Sidebar({ text, staff, counts, theme }: SidebarProps): ReactElement {
  const path = usePathname();
  const current = useMenuCounts(counts, path);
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

      <nav aria-label={text.sections} className="flex-1">
        <ul className="grid gap-1">
          {SECTIONS.filter(
            section => !ADMIN_SECTIONS.includes(section.key) || staff.role === 'admin'
          ).map(section => {
            const counted = COUNTED_SECTIONS.find(key => key === section.key);
            const item = counted ? current[counted] : null;
            const count = item?.count ?? 0;
            return (
              <li key={section.href}>
                <Link
                  href={section.href}
                  aria-current={isCurrent(path, section.href) ? 'page' : undefined}
                  className={classNames(
                    'group relative flex min-h-11 items-center justify-center gap-3 rounded-md text-sm text-text-secondary transition-colors hover:bg-sunken hover:text-text aria-[current=page]:bg-sunken aria-[current=page]:font-medium aria-[current=page]:text-text lg:justify-start lg:px-3',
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
                  {count > 0 && <span className="sr-only">{item?.label}</span>}
                  {count > 0 && (
                    <span
                      aria-hidden="true"
                      className="ml-auto hidden min-w-5 rounded-full bg-accent px-1.5 text-center text-xs text-on-primary lg:block">
                      {count}
                    </span>
                  )}
                  {/* The name as a tooltip while the rail is collapsed (pointer devices only). */}
                  <span className="pointer-events-none absolute left-full top-1/2 z-30 ml-2 -translate-y-1/2 rounded-md border border-border bg-card px-2 py-1 text-xs whitespace-nowrap text-text opacity-0 shadow-popover transition group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none lg:hidden">
                    {text.nav[section.key]}
                    {count > 0 && ` · ${count}`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-border pt-3 lg:pt-4">
        {/* Wide: the person, then a menu behind the dots. */}
        <div className="hidden items-center gap-3 lg:flex">
          <Avatar value={staff.avatar} name={staff.name} />
          <p className="grid min-w-0 flex-1 text-sm">
            <span className="truncate font-medium">{staff.name}</span>
            <span className="text-xs text-text-secondary">
              {text.roles[staff.role]} · {text.withSecondFactor}
            </span>
          </p>
          <AccountMenu
            text={text}
            staff={staff}
            theme={theme}
            align="end"
            trigger={<Icon name="menu" />}
          />
        </div>
        {/* Collapsed: the avatar itself opens the menu, which carries the name. */}
        <div className="flex justify-center lg:hidden">
          <AccountMenu
            text={text}
            staff={staff}
            theme={theme}
            align="start"
            withPerson
            trigger={<Avatar value={staff.avatar} name={staff.name} />}
          />
        </div>
      </div>
    </aside>
  );
}

/** Theme and sign-out behind the trigger; on the collapsed rail it also carries the person. */
function AccountMenu({
  text,
  staff,
  theme,
  align,
  trigger,
  withPerson = false
}: {
  text: Pick<SidebarText, 'accountMenu' | 'theme' | 'signOut' | 'roles' | 'withSecondFactor'>;
  staff: StaffMember;
  theme: Theme;
  align: 'start' | 'end';
  trigger: ReactElement;
  withPerson?: boolean;
}): ReactElement {
  // With the person in the menu, the button itself is only their avatar.
  const label = withPerson
    ? labelWithInitials(`${text.accountMenu}: ${staff.name}`, staff)
    : text.accountMenu;
  const [isSaving, startSaving] = useTransition();
  // The choice shows at once; the server sets the cookie and the page's theme behind it.
  const [shownTheme, showTheme] = useOptimistic(theme);
  return (
    <Popover variant="icon" placement="up" align={align} label={label} trigger={trigger}>
      <div className="grid gap-4" aria-busy={isSaving || undefined}>
        {withPerson && (
          <p className="grid min-w-0 text-sm">
            <span className="truncate font-medium">{staff.name}</span>
            <span className="text-xs text-text-secondary">
              {text.roles[staff.role]} · {text.withSecondFactor}
            </span>
          </p>
        )}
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
