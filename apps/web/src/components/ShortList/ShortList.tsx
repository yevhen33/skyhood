import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type ReactElement,
  type ReactNode
} from 'react';
import { classNames, TextField } from '@skyhood/ui';
import { usePageT } from '../../i18n/pages';
import type { Person } from '../../lib/peopleSchema';
import { findPeople, keepOrder } from '../../lib/peopleList';

/** Up to this many the whole list is in view, and a look down it is faster than typing. */
export const LONG_ABOVE = 10;
/** A few people, the last of them cut off, so that it is clear there are more. */
const LONG_HEIGHT = 'min(26rem, 60dvh)';

interface ShortListProps<P extends Person> {
  people: readonly P[];
  /** Offers to find somebody by name once the list is long. */
  hasSearch?: boolean;
  /** An `<li>` with a key. */
  renderPerson: (person: P) => ReactNode;
}

/** A list of people. A long one scrolls inside its card, so the page stays short. */
export function ShortList<P extends Person>({
  people,
  hasSearch = false,
  renderPerson
}: ShortListProps<P>): ReactElement {
  const text = usePageT().friends;
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  // While somebody is on a row, nobody jumps above it by coming online.
  const [heldOrder, setHeldOrder] = useState<readonly string[] | null>(null);

  const isLong = people.length > LONG_ABOVE;
  const canSearch = hasSearch && isLong;
  const isSearching = canSearch && query.trim() !== '';
  const ordered = heldOrder ? keepOrder(people, heldOrder) : people;
  const found = isSearching ? findPeople(ordered, query) : ordered;

  const hold = () => setHeldOrder(held => held ?? people.map(person => person.id));
  const isHeld = heldOrder !== null;
  useEffect(() => {
    if (!isHeld) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!listRef.current?.contains(event.target as Node)) setHeldOrder(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isHeld]);
  // A row that goes away with the focus sends no blur event.
  useEffect(() => {
    const list = listRef.current;
    if (list?.contains(document.activeElement) || list?.querySelector('[aria-expanded="true"]'))
      return;
    setHeldOrder(null);
  }, [people]);

  const handleBlur = (event: FocusEvent<HTMLUListElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setHeldOrder(null);
  };

  return (
    <div className={classNames('grid grid-cols-1 gap-4', canSearch && 'mt-3')}>
      {canSearch && (
        <TextField
          label={text.find}
          value={query}
          onChange={event => {
            setQuery(event.target.value);
            if (listRef.current) listRef.current.scrollTop = 0;
          }}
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
      {found.length > 0 && (
        <ul
          ref={listRef}
          // Only a long list scrolls: in a short box the menu of a person would be cut off. The
          // height stays while searching, for the same reason.
          className={classNames(
            '@container divide-y divide-border',
            isLong && 'relative -mx-4 overflow-y-auto px-4'
          )}
          style={isLong ? { height: LONG_HEIGHT } : undefined}
          // Safari doesn't focus a clicked button.
          onPointerDown={hold}
          onFocus={hold}
          onBlur={handleBlur}>
          {found.map(renderPerson)}
        </ul>
      )}
    </div>
  );
}
