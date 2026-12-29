import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import {
  Button,
  buttonClassName,
  CARD,
  classNames,
  Select,
  TEXT_LINK,
  TextField
} from '@skyhood/ui';
import { getLanguage, getMessages } from '@/i18n';
import { loadLogPage, loadStaffOptions, type LogPage, type LogPerson } from '@/lib/actionLog';
import { logLabel } from '@/lib/logLabel';
import { isPersonId, LOG_ACTIONS, logHref, parseLogFilters } from '@/lib/logFilters';
import { formatDateTime } from '@/lib/time';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.log };
}

interface LogPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Usernames are shown as typed elsewhere in the panel, ids as they came in the link. */
function personValue(person: string | undefined): string {
  if (!person) return '';
  return isPersonId(person) ? person : `@${person}`;
}

/** Cells stack into a card per entry below lg, where five columns don't fit. */
const CELL = 'px-5 align-top max-lg:block max-lg:px-0 lg:py-4';

export default async function ActionLogPage({ searchParams }: LogPageProps): Promise<ReactElement> {
  const [params, messages, language] = await Promise.all([
    searchParams,
    getMessages(),
    getLanguage()
  ]);
  const text = messages.log;
  const filters = parseLogFilters(params);

  let page: LogPage | null;
  let staff: LogPerson[];
  try {
    [page, staff] = await Promise.all([loadLogPage(filters), loadStaffOptions()]);
  } catch (error) {
    console.error('Loading the log failed', error instanceof Error ? error.message : error);
    page = null;
    staff = [];
  }

  const personLink = (person: LogPerson | null) =>
    person ? (
      <Link href={`/users/${person.id}`} className={classNames(TEXT_LINK, 'wrap-anywhere')}>
        {person.name || messages.users.noName}
      </Link>
    ) : (
      <span className="text-text-secondary">{messages.users.deletedStaff}</span>
    );

  return (
    <div className="grid gap-6">
      <header className="grid max-w-3xl gap-2">
        <h1 className="text-2xl">{messages.nav.log}</h1>
        <p className="text-text-secondary">{text.lead}</p>
      </header>

      <form action="/log" aria-label={text.filters} className="flex flex-wrap items-end gap-4">
        <div className="w-full sm:w-44">
          <Select name="staff" label={text.staff} defaultValue={filters.staff ?? ''}>
            <option value="">{text.all}</option>
            {staff.map(member => (
              <option key={member.id} value={member.id}>
                {member.name || messages.users.noName}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-44">
          <TextField
            name="person"
            label={text.person}
            placeholder={text.personHint}
            defaultValue={personValue(filters.person)}
            autoComplete="off"
            maxLength={40}
          />
        </div>
        <div className="w-full sm:w-52">
          <Select name="action" label={text.action} defaultValue={filters.action ?? ''}>
            <option value="">{text.all}</option>
            {LOG_ACTIONS.map(action => (
              <option key={action} value={action}>
                {text.actionNames[action]}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-44">
          <TextField type="date" name="from" label={text.from} defaultValue={filters.from ?? ''} />
        </div>
        <div className="w-full sm:w-44">
          <TextField type="date" name="to" label={text.to} defaultValue={filters.to ?? ''} />
        </div>
        <div className="flex gap-2">
          <Button type="submit">{text.show}</Button>
          <Link href="/log" className={buttonClassName('text')}>
            {text.reset}
          </Link>
        </div>
      </form>

      {page === null ? (
        <p role="alert" className="text-danger">
          {text.loadFailed}
        </p>
      ) : page.personUnknown && filters.person ? (
        <p className="text-text-secondary">{text.personUnknown(filters.person)}</p>
      ) : page.rows.length === 0 ? (
        <p className="text-text-secondary">{text.empty}</p>
      ) : (
        <div className={classNames(CARD, 'overflow-hidden')}>
          <table className="w-full border-collapse text-left text-sm max-lg:block">
            <thead className="max-lg:sr-only">
              <tr className="text-xs text-text-secondary">
                <th scope="col" className="w-48 px-5 py-3 font-medium">
                  {text.columns.when}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {text.columns.action}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {text.columns.staff}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {text.columns.person}
                </th>
                <th scope="col" className="px-5 py-3 font-medium">
                  {text.columns.reason}
                </th>
              </tr>
            </thead>
            <tbody className="max-lg:block">
              {page.rows.map(row => (
                <tr
                  key={row.id}
                  className="border-t border-border max-lg:grid max-lg:gap-1 max-lg:px-5 max-lg:py-4 max-lg:first:border-t-0">
                  <td className={classNames(CELL, 'whitespace-nowrap text-text-secondary')}>
                    <time dateTime={row.createdAt}>{formatDateTime(row.createdAt, language)}</time>
                  </td>
                  <td className={classNames(CELL, 'font-medium')}>{logLabel(row, messages)}</td>
                  <td className={CELL}>{personLink(row.actor)}</td>
                  <td className={CELL}>
                    <span aria-hidden="true" className="text-text-secondary lg:hidden">
                      →{' '}
                    </span>
                    {!row.target && /_(news|section|post|feed)$/.test(row.action) ? (
                      <span className="text-text-secondary">—</span>
                    ) : (
                      personLink(row.target)
                    )}
                  </td>
                  <td className={classNames(CELL, 'text-text-secondary wrap-anywhere')}>
                    {row.reason ?? text.noReason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {page && (page.nextBefore !== null || filters.before !== undefined) && (
        <nav aria-label={messages.nav.log} className="flex flex-wrap gap-3">
          {filters.before !== undefined && (
            <Link
              href={logHref({ ...filters, before: undefined })}
              className={buttonClassName('secondary')}>
              {text.newest}
            </Link>
          )}
          {page.nextBefore !== null && (
            <Link
              href={logHref({ ...filters, before: page.nextBefore })}
              className={buttonClassName('secondary')}>
              {text.older}
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
