import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type ReactElement,
  type ReactNode
} from 'react';
import { Button, TextField } from '@skyhood/ui';
import { usePageT } from '../../i18n/pages';
import type { Person } from '../../lib/peopleSchema';
import { findPeople, keepOrder } from '../../lib/peopleList';

/** What is in view before "Show all". */
export const SHOWN_AT_FIRST = 20;
/** Up to this many a look down the list is faster than typing. */
export const SEARCH_ABOVE = 10;

interface ShortListProps<P extends Person> {
  people: readonly P[];
  /** Offers to find somebody by name once the list is long. */
  hasSearch?: boolean;
  /** An `<li>` with a key. */
  renderPerson: (person: P) => ReactNode;
}

/** A list of people that stays short however many there are. */
export function ShortList<P extends Person>({
  people,
  hasSearch = false,
  renderPerson
}: ShortListProps<P>): ReactElement {
  const text = usePageT().friends;
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [isAllShown, setIsAllShown] = useState(false);
  // While somebody is on a row, nobody jumps above it by coming online.
  const [heldOrder, setHeldOrder] = useState<readonly string[] | null>(null);

  const canSearch = hasSearch && people.length > SEARCH_ABOVE;
  const isSearching = canSearch && query.trim() !== '';
  const ordered = heldOrder ? keepOrder(people, heldOrder) : people;
  const found = isSearching ? findPeople(ordered, query) : ordered;
  const shown = isAllShown ? found : found.slice(0, SHOWN_AT_FIRST);

  // The button goes away with the click: the focus moves on to the first person it has added.
  useEffect(() => {
    if (!isAllShown) return;
    listRef.current?.children[SHOWN_AT_FIRST]?.querySelector<HTMLElement>(
      'button:enabled, input:enabled'
    )?.focus();
  }, [isAllShown]);

  const handleBlur = (event: FocusEvent<HTMLUListElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setHeldOrder(null);
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      {canSearch && (
        <TextField
          label={text.find}
          value={query}
          onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            // It filters while typing. In a form, Enter would send the form.
            if (event.key === 'Enter') event.preventDefault();
          }}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="done"
        />
      )}
      {canSearch && (
        <p role="status" className="text-sm text-text-secondary empty:sr-only">
          {isSearching && text.findCount(found.length)}
        </p>
      )}
      {shown.length > 0 && (
        <ul
          ref={listRef}
          className="@container divide-y divide-border"
          onFocus={() => setHeldOrder(held => held ?? people.map(person => person.id))}
          onBlur={handleBlur}>
          {shown.map(renderPerson)}
        </ul>
      )}
      {shown.length < found.length && (
        <Button
          variant="secondary"
          className="sm:justify-self-start"
          onClick={() => setIsAllShown(true)}>
          {text.showAll(found.length)}
        </Button>
      )}
    </div>
  );
}
