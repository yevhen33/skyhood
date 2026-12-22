import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactElement } from 'react';
import { Avatar, Button, CARD, classNames, FOCUS_RING, TextField } from '@skyhood/ui';
import { StatusBadge } from '@/components/users/StatusBadge';
import { getLanguage, getMessages } from '@/i18n';
import { isRole } from '@/lib/personRules';
import { searchPeople, type PersonRow } from '@/lib/people';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getMessages()).nav.users };
}

interface UsersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Long enough to be a search, short enough not to be abuse of the database. */
const MAX_QUERY_LENGTH = 50;

export default async function UsersPage({ searchParams }: UsersPageProps): Promise<ReactElement> {
  const [params, messages, language] = await Promise.all([
    searchParams,
    getMessages(),
    getLanguage()
  ]);
  const text = messages.users;
  const query = typeof params.q === 'string' ? params.q.trim().slice(0, MAX_QUERY_LENGTH) : '';

  let people: PersonRow[] | null = [];
  if (query) {
    try {
      people = await searchPeople(query);
    } catch (error) {
      console.error('Searching people failed', error instanceof Error ? error.message : error);
      people = null;
    }
  }

  return (
    <div className="grid max-w-4xl gap-6">
      <header className="grid gap-2">
        <h1 className="text-2xl md:text-3xl">{messages.nav.users}</h1>
        <p className="text-text-secondary">{text.lead}</p>
      </header>
      <form role="search" action="/users" className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <TextField
            name="q"
            type="search"
            label={text.search}
            defaultValue={query}
            maxLength={MAX_QUERY_LENGTH}
            autoComplete="off"
          />
        </div>
        <Button type="submit">{text.searchButton}</Button>
      </form>
      {people === null && (
        <p role="alert" className="text-danger">
          {text.loadFailed}
        </p>
      )}
      {people && query && people.length === 0 && (
        <p className="text-text-secondary">{text.noResults(query)}</p>
      )}
      {people && people.length > 0 && (
        <ul
          aria-label={text.results}
          className={classNames(CARD, 'divide-y divide-border overflow-hidden')}>
          {people.map(person => (
            <li key={person.id}>
              <Link
                href={`/users/${person.id}`}
                className={classNames(
                  'flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm transition-colors hover:bg-sunken',
                  FOCUS_RING,
                  'focus-visible:-outline-offset-2'
                )}>
                <span className="flex min-w-0 flex-1 basis-48 items-center gap-3">
                  <Avatar value={person.avatar} name={person.name} />
                  <span className="grid min-w-0">
                    <span className="truncate font-medium">{person.name || text.noName}</span>
                    {person.username && (
                      <span className="truncate text-xs text-text-secondary">
                        @{person.username}
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-text-secondary">
                  {isRole(person.role) ? text.roleNames[person.role] : person.role}
                </span>
                <StatusBadge person={person} text={text} language={language} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
