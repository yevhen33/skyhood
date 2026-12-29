import Link from 'next/link';
import type { ReactElement } from 'react';
import { Avatar, CARD, classNames, TEXT_LINK } from '@skyhood/ui';
import type { Messages } from '@/i18n/en';
import type { Person } from '@/lib/reports';
import {
  canActOn,
  canTakeOver,
  reportedContent,
  SUSPENSION_DAYS,
  type ReportGroup,
  type ReportTab,
  type StaffRole
} from '@/lib/reportQueue';
import { formatDate } from '@/lib/time';
import { DecisionForm } from './DecisionForm';
import { ShowContentForm } from './ShowContentForm';
import { TakeOverForm } from './TakeOverForm';

interface ReportPanelProps {
  group: ReportGroup;
  tab: ReportTab;
  people: Record<string, Person>;
  staff: { id: string; role: StaffRole };
  text: Messages['reports'];
  openCard: string;
  errors: Messages['actionErrors'];
  language: string;
}

/** The reports about one person, and the decision on them. */
export function ReportPanel({
  group,
  tab,
  people,
  staff,
  text,
  openCard,
  errors,
  language
}: ReportPanelProps): ReactElement {
  const person = people[group.personId];
  const name = person?.name || text.deletedAccount;
  const nameOf = (id: string | null) => (id && people[id]?.name) || text.deletedAccount;
  const notes = group.reports.filter(report => report.details);

  const contents = reportedContent(group.reports);
  // Whether it's still hidden isn't known here: the database says so if it isn't.
  const canShowAgain =
    tab === 'closed' && group.decision === 'hide_content' && person && canActOn(staff, person);

  let action: ReactElement;
  if (tab === 'closed') {
    action = (
      <div className="grid gap-1 text-sm">
        <p className="font-medium">
          {text.closedBy(
            group.decision ? text.decisions[group.decision] : '',
            nameOf(group.closedBy),
            formatDate(group.latestAt, language)
          )}
        </p>
        {group.decisionReason && <p className="text-text-secondary">{group.decisionReason}</p>}
      </div>
    );
  } else if (group.assignedTo && group.assignedTo !== staff.id) {
    const isOpenToMe =
      person && canActOn(staff, person) && canTakeOver(staff, people[group.assignedTo]);
    action = (
      <div className="grid gap-4">
        <p className="text-sm text-text-secondary">{text.takenBy(nameOf(group.assignedTo))}</p>
        {isOpenToMe && <TakeOverForm person={person.id} label={text.take} errors={errors} />}
      </div>
    );
  } else if (!person || !canActOn(staff, person)) {
    action = <p className="text-sm text-text-secondary">{text.notYourRank}</p>;
  } else {
    action = (
      <div className="grid gap-4">
        {group.assignedTo === staff.id && (
          <p className="text-sm text-text-secondary">{text.takenByYou}</p>
        )}
        <DecisionForm
          person={group.personId}
          reports={group.reports.map(report => report.id)}
          canTake={tab === 'new'}
          hasContent={contents.length > 0}
          text={{
            decisionTitle: text.decisionTitle,
            decisions: text.decisions,
            daysTitle: text.daysTitle,
            days: SUSPENSION_DAYS.map(days => ({ value: String(days), label: text.days(days) })),
            reasonLabel: text.reasonLabel,
            reasonHint: text.reasonHint,
            apply: text.apply,
            take: text.take,
            errors
          }}
        />
      </div>
    );
  }

  return (
    <section
      aria-labelledby="report-person"
      className={classNames(CARD, 'grid content-start gap-5 p-5 md:p-6')}>
      <header className="flex items-center gap-3">
        <Avatar value={person?.avatar} name={name} />
        <div className="grid min-w-0">
          <h2 id="report-person" className="text-lg font-medium wrap-anywhere">
            {name}
          </h2>
          <p className="text-sm text-text-secondary wrap-anywhere">
            {[
              person?.username && `@${person.username}`,
              person?.createdAt && text.accountSince(formatDate(person.createdAt, language))
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </header>
      {person && (
        <Link
          href={`/users/${person.id}`}
          className={classNames(TEXT_LINK, 'justify-self-start text-sm')}>
          {openCard}
        </Link>
      )}
      <ul className="flex flex-wrap gap-2" aria-label={text.columns.reason}>
        {group.reasons.map(({ reason, count }) => (
          <li key={reason} className="rounded-full bg-sunken px-3 py-1 text-xs font-medium">
            {text.reasons[reason]} · {text.reportCount(count)}
          </li>
        ))}
      </ul>
      <div className="grid gap-2 rounded-md bg-sunken p-4">
        <h3 className="text-xs text-text-secondary">{text.notesTitle}</h3>
        {notes.length > 0 ? (
          <ul className="grid gap-3">
            {notes.map(report => (
              <li key={report.id} className="text-sm wrap-anywhere whitespace-pre-line">
                {report.details}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm">{text.noNote}</p>
        )}
      </div>
      {contents.length > 0 ? (
        <div className="grid gap-2">
          <h3 className="text-xs text-text-secondary">{text.contentTitle}</h3>
          <ul className="grid gap-3">
            {contents.map(content => (
              <li key={content.id} className="grid gap-3 rounded-md border border-border p-4">
                <p className="text-sm wrap-anywhere whitespace-pre-line">{content.text}</p>
                {canShowAgain && (
                  <ShowContentForm
                    kind={content.kind}
                    id={content.id}
                    text={{
                      show: text.showAgain,
                      shown: text.shownAgain,
                      reasonLabel: text.reasonLabel,
                      errors
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs text-text-secondary">{text.noEvidence}</p>
      )}
      {action}
    </section>
  );
}
