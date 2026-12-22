import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { ReactElement } from 'react';
import { CARD, classNames, TEXT_LINK } from '@skyhood/ui';
import { ReasonButton, type ReasonText } from '@/components/ReasonButton';
import { actOnPerson } from '../actions';
import { RoleForm } from '@/components/users/RoleForm';
import { StatusBadge } from '@/components/users/StatusBadge';
import { getLanguage, getMessages } from '@/i18n';
import { NO_ACCESS_PATH } from '@/lib/gate';
import { logHref } from '@/lib/logFilters';
import { logLabel } from '@/lib/logLabel';
import { loadPersonCard, type PersonCard } from '@/lib/people';
import { allowedActions, isRole } from '@/lib/personRules';
import { getStaffMember } from '@/lib/staff';
import { formatDate, formatDateTime, formatWhen } from '@/lib/time';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.users };
}

interface UserPageProps {
  params: Promise<{ id: string }>;
}

const SECTION = classNames(CARD, 'grid content-start gap-4 p-5 md:p-6');

export default async function UserPage({ params }: UserPageProps): Promise<ReactElement> {
  const [{ id }, messages, language, staff] = await Promise.all([
    params,
    getMessages(),
    getLanguage(),
    getStaffMember()
  ]);
  if (!staff) redirect(NO_ACCESS_PATH);
  if (!UUID.test(id)) notFound();
  const text = messages.users;

  let card: PersonCard | null;
  try {
    card = await loadPersonCard(id);
  } catch (error) {
    console.error('Loading a person failed', error instanceof Error ? error.message : error);
    return (
      <p role="alert" className="text-danger">
        {text.loadFailed}
      </p>
    );
  }
  if (!card) {
    return (
      <div className="grid gap-4">
        <p>{text.notFound}</p>
        <Link href="/users" className={classNames(TEXT_LINK, 'justify-self-start')}>
          {text.back}
        </Link>
      </div>
    );
  }

  const { person } = card;
  const name = person.name || text.noName;
  const allowed = allowedActions(staff, person);
  const reasonText: ReasonText = {
    reasonLabel: messages.reports.reasonLabel,
    reasonHint: messages.reports.reasonHint,
    cancel: text.cancel,
    errors: messages.actionErrors
  };
  const accountActions = (['lift', 'hide_name', 'ban'] as const).filter(action =>
    allowed.has(action)
  );

  return (
    <div className="grid gap-6">
      <header className="grid gap-2">
        <Link href="/users" className={classNames(TEXT_LINK, 'justify-self-start text-sm')}>
          {text.back}
        </Link>
        <h1 className="text-2xl wrap-anywhere">{name}</h1>
        <p className="text-text-secondary wrap-anywhere">
          {[
            person.username && `@${person.username}`,
            messages.reports.accountSince(formatDate(person.createdAt, language)),
            staff.role === 'admin' && text.emailAdminsOnly
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="grid gap-6">
          <section aria-labelledby="status-title" className={SECTION}>
            <h2 id="status-title" className="text-lg font-medium">
              {text.statusTitle}
            </h2>
            <div>
              <StatusBadge person={person} text={text} language={language} />
            </div>
            <dl className="flex flex-wrap gap-x-10 gap-y-3">
              {(
                [
                  ['reportsAbout', card.reportsAbout],
                  ['reportsBy', card.reportsBy],
                  ['friends', card.friends]
                ] as const
              )
                .filter(([, value]) => value !== null)
                .map(([key, value]) => (
                  <div key={key} className="grid">
                    <dt className="order-2 text-xs text-text-secondary">{text.counters[key]}</dt>
                    <dd className="order-1 text-2xl">{value}</dd>
                  </div>
                ))}
            </dl>
            {accountActions.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {accountActions.map(action => (
                  <ReasonButton
                    key={action}
                    act={actOnPerson}
                    fields={{ person: person.id, action }}
                    label={text.actions[action]}
                    title={text.confirm[action](name)}
                    effect={text.effects[action]}
                    variant={action === 'ban' ? 'danger' : 'secondary'}
                    confirmVariant={action === 'ban' ? 'danger' : 'primary'}
                    text={reasonText}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="log-title" className={classNames(CARD, 'grid content-start')}>
            <div className="grid gap-1 p-5 md:px-6">
              <h2 id="log-title" className="text-lg font-medium">
                {text.logTitle}
              </h2>
              <p className="text-sm text-text-secondary">{text.logLead}</p>
              {card.log.length > 0 && (
                <Link
                  href={logHref({ person: person.username ?? person.id })}
                  className={classNames(TEXT_LINK, 'justify-self-start text-sm')}>
                  {messages.log.allOfPerson}
                </Link>
              )}
            </div>
            <ol className="divide-y divide-border border-t border-border">
              {[
                ...card.log.map(entry => ({
                  key: String(entry.id),
                  at: entry.createdAt,
                  what: `${logLabel(entry, messages)} · ${entry.actorName || text.deletedStaff}`,
                  why: entry.reason
                })),
                {
                  key: 'created',
                  at: person.createdAt,
                  what: `${text.accountCreated} · ${text.system}`,
                  why: null
                }
              ].map(row => (
                <li
                  key={row.key}
                  className="grid gap-1 px-5 py-4 text-sm sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4 md:px-6">
                  <time dateTime={row.at} className="text-text-secondary">
                    {formatDateTime(row.at, language)}
                  </time>
                  <div className="grid gap-1">
                    <p className="font-medium">{row.what}</p>
                    {row.why && <p className="text-text-secondary wrap-anywhere">{row.why}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="grid gap-6">
          <section aria-labelledby="role-title" className={SECTION}>
            <h2 id="role-title" className="text-lg font-medium">
              {text.roleTitle}
            </h2>
            <p className="text-sm text-text-secondary">{text.roleLead}</p>
            {allowed.has('set_role') && isRole(person.role) ? (
              <RoleForm
                person={person.id}
                role={person.role}
                text={{
                  ...reasonText,
                  roleTitle: text.roleTitle,
                  roleSave: text.roleSave,
                  roleNames: text.roleNames
                }}
              />
            ) : (
              <p className="font-medium">
                {isRole(person.role) ? text.roleNames[person.role] : person.role}
              </p>
            )}
          </section>

          <section aria-labelledby="profile-title" className={SECTION}>
            <h2 id="profile-title" className="text-lg font-medium">
              {text.profileTitle}
            </h2>
            <dl className="grid gap-4 text-sm">
              {[
                [text.nameLabel, person.displayName ?? text.noName],
                [
                  text.visibilityLabel,
                  person.visibility in text.visibility
                    ? text.visibility[person.visibility as keyof typeof text.visibility]
                    : person.visibility
                ],
                [
                  text.lastSignIn,
                  card.lastSignInAt ? formatWhen(card.lastSignInAt, language) : text.never
                ],
                ...(card.email ? [[text.emailLabel, card.email]] : [])
              ].map(([label, value]) => (
                <div key={label} className="grid gap-1">
                  <dt className="text-xs text-text-secondary">{label}</dt>
                  <dd className="wrap-anywhere">{value}</dd>
                </div>
              ))}
            </dl>
            {allowed.has('delete') && (
              <div>
                <ReasonButton
                  act={actOnPerson}
                  fields={{ person: person.id, action: 'delete' }}
                  label={text.actions.delete}
                  title={text.confirm.delete(name)}
                  effect={text.effects.delete}
                  variant="secondary"
                  confirmVariant="danger"
                  text={reasonText}
                />
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
