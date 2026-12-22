import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@skyhood/ui';
import type { Place } from '../../api/types';
import { useRedetectLocation } from '../../hooks/queries';
import { useT } from '../../i18n';
import { Icon } from '../Icon/Icon';
import { FavoritesEditor, PlaceText, SavedCities } from './SavedCities';
import { optionId, type SearchMessage } from './searchOptions';

interface SearchPanelProps {
  listboxId: string;
  isTyping: boolean;
  results: Place[];
  activeIndex: number;
  message?: SearchMessage;
  onActivate: (index: number) => void;
  onSelect: (place: Place) => void;
  /** A saved city or the current location was picked. */
  onFinish: () => void;
}

/** What is under the search field: saved cities, or the results once something is typed. */
export default function SearchPanel({
  listboxId,
  isTyping,
  results,
  activeIndex,
  message,
  onActivate,
  onSelect,
  onFinish
}: SearchPanelProps): ReactElement {
  const t = useT();
  const navigate = useNavigate();
  const redetectLocation = useRedetectLocation();
  const [isEditing, setIsEditing] = useState(false);
  const doneRef = useRef<HTMLButtonElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  const locationRef = useRef<HTMLButtonElement>(null);

  // The button that starts or ends the editing disappears together with the focus on it. Escape
  // closes the panel only while the focus is inside.
  const wasEditingRef = useRef(isEditing);
  useEffect(() => {
    if (wasEditingRef.current === isEditing) return;
    wasEditingRef.current = isEditing;
    // Without favorites there is nothing left to edit.
    (isEditing ? doneRef : editRef.current ? editRef : locationRef).current?.focus();
  }, [isEditing]);

  return (
    <>
      {!isTyping && isEditing && (
        <FavoritesEditor doneRef={doneRef} onDone={() => setIsEditing(false)} />
      )}
      {!isTyping && !isEditing && (
        <div className="grid gap-2">
          <Button
            ref={locationRef}
            variant="text"
            className="-ml-3 justify-self-start"
            onClick={() => {
              onFinish();
              // Ask again even if an earlier attempt fell back to the default city.
              void redetectLocation();
              navigate('/');
            }}>
            <Icon name="location" size={20} />
            {t.search.myLocation}
          </Button>
          <SavedCities editRef={editRef} onEdit={() => setIsEditing(true)} onSelect={onFinish} />
        </div>
      )}
      {results.length > 0 && (
        <>
          <h2 className="pb-1 text-sm font-medium text-text-muted">{t.search.results}</h2>
          <ul id={listboxId} role="listbox" aria-label={t.search.results}>
            {results.map((place, index) => (
              // Keyboard selection is handled on the input via aria-activedescendant.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={place.id}
                id={optionId(listboxId, index)}
                role="option"
                aria-selected={index === activeIndex}
                onPointerDown={event => event.preventDefault()}
                onClick={() => onSelect(place)}
                onMouseEnter={() => onActivate(index)}
                className="-mx-2 flex min-h-14 cursor-pointer items-center gap-3 rounded-md px-2 py-2 aria-selected:bg-sunken">
                <Icon name="location" size={20} className="shrink-0 text-text-secondary" />
                <PlaceText place={place} />
              </li>
            ))}
          </ul>
        </>
      )}
      <div role="status">
        {message && (
          <div className="grid justify-items-center gap-1 py-6 text-center">
            <Icon name="search" className="text-text-muted" />
            {message.title && <p className="text-base font-medium">{message.title}</p>}
            <p className="text-sm text-text-secondary">{message.text}</p>
          </div>
        )}
      </div>
    </>
  );
}
