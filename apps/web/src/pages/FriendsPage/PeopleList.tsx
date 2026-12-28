import { useId, type ReactElement, type ReactNode } from 'react';
import {
  Avatar,
  Button,
  CARD,
  classNames,
  FOCUS_RING,
  Popover,
  usePopoverClose
} from '@skyhood/ui';
import { Icon } from '../../components/Icon/Icon';
import { ShortList } from '../../components/ShortList/ShortList';
import type { PeopleAction } from '../../api/people';
import { usePageT } from '../../i18n/pages';
import { personName, type Person } from '../../lib/peopleSchema';

/** Everything a row can offer: a change, a report (asks for details first), or a chat (#76). */
export type RowAction = PeopleAction | 'report' | 'write';

export type ActOn = (action: RowAction, person: Person) => void;

/** The main step for a person stands out; the rest are plain. */
const PRIMARY = new Set<RowAction>(['accept', 'ask', 'write']);

const NO_ACTIONS: readonly RowAction[] = [];

const DANGEROUS = new Set<RowAction>(['unfriend', 'block', 'report']);

interface MenuItemProps {
  label: string;
  isDanger: boolean;
  disabled: boolean;
  onSelect: () => void;
}

function MenuItem({ label, isDanger, disabled, onSelect }: MenuItemProps): ReactElement {
  const close = usePopoverClose();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        // First: a dialog that the action opens takes the focus from the menu's button.
        close();
        onSelect();
      }}
      className={classNames(
        'flex min-h-11 w-full cursor-pointer items-center rounded-md px-3 text-left text-sm hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50',
        FOCUS_RING,
        isDanger && 'text-danger'
      )}>
      {label}
    </button>
  );
}

interface PersonRowProps {
  person: Person;
  /** Buttons in view. */
  actions: readonly RowAction[];
  /** Less common steps, in the "More" menu. */
  menu?: readonly RowAction[];
  /** Said instead of buttons. */
  note?: string;
  /** Shown only for friends who share their status, while they are online. */
  isOnline?: boolean;
  isBusy: boolean;
  onAct: ActOn;
}

export function PersonRow({
  person,
  actions,
  menu = NO_ACTIONS,
  note,
  isOnline = false,
  isBusy,
  onAct
}: PersonRowProps): ReactElement {
  const text = usePageT().friends;
  const nameId = useId();
  const buttonId = useId();
  return (
    // The menu stays next to the name; the buttons go under it when the card is narrow.
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 py-4 @md:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative flex shrink-0">
          <Avatar value={person.avatar} name={personName(person)} />
          {isOnline && (
            // The words below say the same; the dot is for a quick look down the list.
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-card bg-good"
            />
          )}
        </span>
        <p id={nameId} className="grid min-w-0 wrap-anywhere">
          <span className="font-medium">{personName(person)}</span>
          {person.username && (
            <span className="text-sm text-text-secondary">@{person.username}</span>
          )}
          {isOnline && <span className="text-sm text-good">{text.online}</span>}
        </p>
      </div>
      {(note || actions.length > 0) && (
        <div className="col-span-2 flex flex-wrap items-center gap-2 @md:col-span-1 @md:col-start-2 @md:row-start-1">
          {note && <p className="text-sm text-text-secondary">{note}</p>}
          {actions.map(action => (
            <Button
              key={action}
              id={`${buttonId}-${action}`}
              // "Accept" alone says nothing in a list of buttons.
              aria-labelledby={`${buttonId}-${action} ${nameId}`}
              variant={PRIMARY.has(action) ? 'primary' : 'secondary'}
              disabled={isBusy}
              onClick={() => onAct(action, person)}>
              {text.actions[action]}
            </Button>
          ))}
        </div>
      )}
      {menu.length > 0 && (
        <div className="col-start-2 row-start-1 @md:col-start-3">
          <Popover
            variant="icon"
            align="end"
            label={text.more(personName(person))}
            trigger={<Icon name="more" />}>
            <ul className="grid">
              {menu.map(action => (
                <li key={action}>
                  <MenuItem
                    label={text.actions[action]}
                    isDanger={DANGEROUS.has(action)}
                    disabled={isBusy}
                    onSelect={() => onAct(action, person)}
                  />
                </li>
              ))}
            </ul>
          </Popover>
        </div>
      )}
    </li>
  );
}

interface PeopleListProps {
  title: string;
  people: readonly Person[];
  actionsFor: (person: Person) => readonly RowAction[];
  menuFor?: (person: Person) => readonly RowAction[];
  /** Without it an empty list isn't shown at all. */
  emptyText?: ReactNode;
  onlineIds?: ReadonlySet<string>;
  /** A field to find somebody by name, once the list is long. */
  hasSearch?: boolean;
  isBusy: boolean;
  onAct: ActOn;
}

export function PeopleList({
  title,
  people,
  actionsFor,
  menuFor,
  emptyText,
  onlineIds,
  hasSearch,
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
        <ShortList
          people={people}
          hasSearch={hasSearch}
          renderPerson={person => (
            <PersonRow
              key={person.id}
              person={person}
              actions={actionsFor(person)}
              menu={menuFor?.(person)}
              isOnline={onlineIds?.has(person.id)}
              isBusy={isBusy}
              onAct={onAct}
            />
          )}
        />
      )}
    </section>
  );
}
