import Link from 'next/link';
import type { ReactElement } from 'react';
import { Avatar, CARD, classNames, FOCUS_RING } from '@skyhood/ui';
import type { Messages } from '@/i18n/en';
import type { Person } from '@/lib/reports';
import type { ReportGroup, ReportTab } from '@/lib/reportQueue';
import { formatWhen } from '@/lib/time';

interface ReportListProps {
  groups: ReportGroup[];
  tab: ReportTab;
  selected: string | undefined;
  people: Record<string, Person>;
  text: Messages['reports'];
  language: string;
}

/** Wide screens: the four columns of the design. Narrow ones: the same cells wrap under the name. */
const ROW =
  'grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_4rem_8rem] md:items-center';

export function ReportList({
  groups,
  tab,
  selected,
  people,
  text,
  language
}: ReportListProps): ReactElement {
  if (groups.length === 0) {
    return <p className={classNames(CARD, 'p-6 text-text-secondary')}>{text.empty[tab]}</p>;
  }
  return (
    <div className={classNames(CARD, 'overflow-hidden')}>
      {/* The list items say the same in words; this row only labels the columns for the eye. */}
      <div
        aria-hidden="true"
        className={classNames(
          ROW,
          'hidden border-b border-border px-4 py-3 text-xs text-text-secondary md:grid'
        )}>
        <span>{text.columns.person}</span>
        <span>{text.columns.reason}</span>
        <span>{text.columns.count}</span>
        <span>{text.columns.when}</span>
      </div>
      <ul className="divide-y divide-border">
        {groups.map(group => {
          const person = people[group.personId];
          const name = person?.name || text.deletedAccount;
          const [top] = group.reasons;
          const params = new URLSearchParams({ tab, person: group.key });
          return (
            <li key={group.key}>
              <Link
                href={`/reports?${params}`}
                aria-current={group.key === selected ? 'true' : undefined}
                className={classNames(
                  ROW,
                  'px-4 py-3 text-sm transition-colors hover:bg-sunken aria-[current=true]:bg-accent-soft',
                  FOCUS_RING,
                  'focus-visible:-outline-offset-2'
                )}>
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar value={person?.avatar} name={name} />
                  <span className="grid min-w-0">
                    <span className="truncate font-medium">{name}</span>
                    {person?.username && (
                      <span className="truncate text-xs text-text-secondary">
                        @{person.username}
                      </span>
                    )}
                  </span>
                </span>
                <span className="col-start-1 md:col-start-auto">
                  {top && text.reasons[top.reason]}
                  {tab === 'closed' && group.decision && (
                    <span className="block text-xs text-text-secondary">
                      {text.decisions[group.decision]}
                    </span>
                  )}
                </span>
                <span className="row-start-1 col-start-2 justify-self-end md:row-start-auto md:col-start-auto md:justify-self-start">
                  <span aria-hidden="true">{group.reports.length}</span>
                  <span className="sr-only">{text.reportCount(group.reports.length)}</span>
                </span>
                <span className="col-start-1 text-xs text-text-secondary md:col-start-auto md:text-sm">
                  {formatWhen(group.latestAt, language)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
