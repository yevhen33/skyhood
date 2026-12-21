import { useEffect, useRef, useState, type ReactElement, type SubmitEvent } from 'react';
import { useSearchParams } from 'react-router';
import { Button, CARD, classNames, TextField } from '@skyhood/ui';
import { useSearchPeople } from '../../hooks/usePeople';
import { usePageT } from '../../i18n/pages';
import type { Relation } from '../../lib/peopleSchema';
import { peopleErrorText } from './peopleErrorText';
import { PersonRow, type ActOn } from './PeopleList';

const MIN_QUERY_LENGTH = 3;

interface PeopleSearchProps {
  relationOf: (id: string) => Relation | undefined;
  isBusy: boolean;
  onAct: ActOn;
}

export function PeopleSearch({ relationOf, isBusy, onAct }: PeopleSearchProps): ReactElement {
  const t = usePageT();
  const text = t.friends;
  const search = useSearchPeople();
  const [searchParams] = useSearchParams();
  const invited = searchParams.get('add') ?? '';
  const [query, setQuery] = useState(invited);
  const [isTooShort, setIsTooShort] = useState(false);

  const run = (text: string) => {
    const username = text.trim().replace(/^@/, '');
    setIsTooShort(username.length < MIN_QUERY_LENGTH);
    if (username.length >= MIN_QUERY_LENGTH) search.mutate(username);
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    run(query);
  };

  // An invite link: show the person at once, once per visit.
  const runInvite = useRef(() => run(invited));
  useEffect(() => {
    if (invited) runInvite.current();
  }, [invited]);

  return (
    <section
      aria-labelledby="search-title"
      className={classNames(CARD, 'grid grid-cols-1 gap-4 p-5 md:p-8')}>
      <h2 id="search-title" className="text-lg font-medium">
        {text.searchTitle}
      </h2>
      <form role="search" className="grid gap-4" onSubmit={handleSubmit} noValidate>
        <TextField
          label={t.account.username}
          hint={text.searchHint}
          error={isTooShort ? text.searchTooShort : undefined}
          value={query}
          onChange={event => setQuery(event.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
        />
        <Button type="submit" disabled={search.isPending} className="sm:justify-self-start">
          {text.search}
        </Button>
      </form>
      <p role="status" className="text-sm text-text-secondary empty:hidden">
        {search.isPending && text.searching}
        {search.isSuccess && text.found(search.data.length)}
        {search.isError && <span className="text-danger">{peopleErrorText(search.error, t)}</span>}
      </p>
      {search.isSuccess && search.data.length > 0 && (
        <ul className="divide-y divide-border">
          {search.data.map(person => {
            const relation = relationOf(person.id);
            return (
              <PersonRow
                key={person.id}
                person={person}
                actions={
                  relation === 'request_received'
                    ? ['accept', 'report']
                    : relation
                      ? ['report']
                      : ['ask', 'block', 'report']
                }
                note={
                  relation === 'friend' || relation === 'request_sent'
                    ? text.notes[relation]
                    : undefined
                }
                isBusy={isBusy}
                onAct={onAct}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}
