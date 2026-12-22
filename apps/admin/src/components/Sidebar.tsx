'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useOptimistic, useTransition, type ReactElement } from 'react';
import { Avatar, Button, classNames, FOCUS_RING, SegmentedControl, Wordmark } from '@skyhood/ui';
import { setTheme, signOut } from '@/app/actions';
import type { Messages } from '@/i18n/en';
import type { StaffMember } from '@/lib/staff';
import { THEMES, type Theme } from '@/lib/theme';
import { AdminTag } from './AdminTag';

const SECTIONS = [
  { href: '/', key: 'overview' },
  { href: '/reports', key: 'reports' },
  { href: '/users', key: 'users' },
  { href: '/news', key: 'news' },
  { href: '/messages', key: 'messages' },
  { href: '/log', key: 'log' }
] as const;

/** Only strings: a client component can't receive the message functions. */
export type SidebarText = Pick<
  Messages,
  'sections' | 'nav' | 'roles' | 'withSecondFactor' | 'signOut' | 'theme'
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

/** Wide screens: a column on the left. Narrow ones: the same blocks above the page. */
export function Sidebar({ text, staff, counts, theme }: SidebarProps): ReactElement {
  const path = usePathname();
  const [isSaving, startSaving] = useTransition();
  // The choice shows at once; the server sets the cookie and the page's theme behind it.
  const [shownTheme, showTheme] = useOptimistic(theme);
  return (
    <aside className="flex flex-col gap-6 border-b border-border bg-card px-4 py-5 lg:sticky lg:top-0 lg:h-dvh lg:justify-between lg:border-r lg:border-b-0 lg:px-3 lg:py-6">
      <div className="grid gap-5 lg:gap-8">
        <Link
          href="/"
          className={classNames(
            'flex items-center gap-2 justify-self-start rounded-sm text-text lg:px-2',
            FOCUS_RING
          )}>
          <Wordmark label="Skyhood" />
          <AdminTag />
        </Link>
        <nav aria-label={text.sections}>
          <ul className="flex flex-wrap gap-1 lg:grid">
            {SECTIONS.filter(section => section.key !== 'messages' || staff.role === 'admin').map(
              section => {
                const count =
                  section.key === 'reports' || section.key === 'messages'
                    ? (counts[section.key] ?? 0)
                    : 0;
                const badge =
                  section.key === 'reports' || section.key === 'messages'
                    ? text.badges[section.key]
                    : undefined;
                return (
                  <li key={section.href}>
                    <Link
                      href={section.href}
                      aria-current={isCurrent(path, section.href) ? 'page' : undefined}
                      className={classNames(
                        'flex min-h-11 items-center gap-2 rounded-md px-3 text-sm text-text-secondary transition-colors hover:bg-sunken hover:text-text aria-[current=page]:bg-sunken aria-[current=page]:font-medium aria-[current=page]:text-text',
                        FOCUS_RING
                      )}>
                      {text.nav[section.key]}
                      {count > 0 && (
                        <span className="ml-auto min-w-5 rounded-full bg-accent px-1.5 pl-2 text-center text-xs text-on-primary">
                          <span aria-hidden="true">{count}</span>
                          <span className="sr-only">{badge}</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              }
            )}
          </ul>
        </nav>
      </div>
      <div className="grid gap-4 border-t border-border pt-4">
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
        <div className="flex items-center gap-3" aria-busy={isSaving || undefined}>
          <Avatar value={staff.avatar} name={staff.name} />
          <p className="grid min-w-0 flex-1 text-sm">
            <span className="truncate font-medium">{staff.name}</span>
            <span className="text-xs text-text-secondary">
              {text.roles[staff.role]} · {text.withSecondFactor}
            </span>
          </p>
          <form action={signOut}>
            <Button type="submit" variant="text">
              {text.signOut}
            </Button>
          </form>
        </div>
      </div>
    </aside>
  );
}
