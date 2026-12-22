import Link from 'next/link';
import type { ReactElement } from 'react';
import { classNames, FOCUS_RING } from '@skyhood/ui';
import type { Messages } from '@/i18n/en';
import { REPORT_TABS, type ReportTab } from '@/lib/reportQueue';

interface ReportTabsProps {
  tab: ReportTab;
  counts: { new: number; in_progress: number };
  text: Messages['reports'];
}

/** Links, not ARIA tabs: each state is its own address and the list reloads with it. */
export function ReportTabs({ tab, counts, text }: ReportTabsProps): ReactElement {
  return (
    <nav aria-label={text.tabsLabel}>
      <ul className="flex flex-wrap gap-2">
        {REPORT_TABS.map(value => {
          const count = value === 'closed' ? 0 : counts[value];
          return (
            <li key={value}>
              <Link
                href={`/reports?tab=${value}`}
                aria-current={value === tab ? 'page' : undefined}
                className={classNames(
                  'flex min-h-11 items-center gap-2 rounded-full border border-border-strong px-4 text-sm font-medium transition-colors hover:bg-sunken aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-on-primary',
                  FOCUS_RING
                )}>
                {text.tabs[value]}
                {count > 0 && (
                  <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs text-on-primary">
                    <span aria-hidden="true">{count}</span>
                    <span className="sr-only">{text.reportCount(count)}</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
