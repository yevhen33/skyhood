import { useId, type ReactElement } from 'react';
import { Avatar, Button, CARD, classNames } from '@skyhood/ui';
import type { PeopleAction } from '../../api/people';
import { usePageT } from '../../i18n/pages';
import { personName, type Person } from '../../lib/peopleSchema';

/** Everything a row can offer: a change, or a report, which asks for details first. */
export type RowAction = PeopleAction | 'report';

export type ActOn = (action: RowAction, person: Person) => void;

interface PersonRowProps {
  person: Person;
  actions: readonly RowAction[];
  /** Said instead of buttons. */
  note?: string;
  isBusy: boolean;
  onAct: ActOn;
}

export function PersonRow({ person, actions, note, isBusy, onAct }: PersonRowProps): ReactElement {
  const text = usePageT().friends;
  const nameId = useId();
  const buttonId = useId();
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-4">
      <div className="flex min-w-0 flex-[1_1_10rem] items-center gap-3">
        <Avatar value={person.avatar} name={personName(person)} />
        <p id={nameId} className="grid min-w-0 wrap-anywhere">
          <span className="font-medium">{personName(person)}</span>
          {person.username && (
            <span className="text-sm text-text-secondary">@{person.username}</span>
          )}
        </p>
      </div>
      {note && <p className="text-sm text-text-secondary">{note}</p>}
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {actions.map((action, index) => (
            <Button
              key={action}
              id={`${buttonId}-${action}`}
              // "Accept" alone says nothing in a list of buttons.
              aria-labelledby={`${buttonId}-${action} ${nameId}`}
              variant={index === 0 ? 'secondary' : 'text'}
              disabled={isBusy}
              onClick={() => onAct(action, person)}>
              {text.actions[action]}
            </Button>
          ))}
        </div>
      )}
    </li>
  );
}

interface PeopleListProps {
  title: string;
  people: readonly Person[];
  actionsFor: (person: Person) => readonly RowAction[];
  /** Without it an empty list isn't shown at all. */
  emptyText?: string;
  isBusy: boolean;
  onAct: ActOn;
}

export function PeopleList({
  title,
  people,
  actionsFor,
  emptyText,
  isBusy,
  onAct
}: PeopleListProps): ReactElement | null {
  const titleId = useId();
  if (people.length === 0 && !emptyText) return null;
  return (
    <section aria-labelledby={titleId} className={classNames(CARD, 'p-5 md:p-8')}>
      <h2 id={titleId} className="text-lg font-medium">
        {title}
      </h2>
      {people.length === 0 ? (
        <p className="mt-3 text-text-secondary">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-border">
          {people.map(person => (
            <PersonRow
              key={person.id}
              person={person}
              actions={actionsFor(person)}
              isBusy={isBusy}
              onAct={onAct}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
