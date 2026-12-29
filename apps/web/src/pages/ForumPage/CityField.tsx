import { useId, useState, type ReactElement } from 'react';
import { Button, Dialog, IconButton, TextField } from '@skyhood/ui';
import type { ForumPlace } from '../../api/forum';
import type { Place } from '../../api/types';
import { Icon } from '../../components/Icon/Icon';
import { usePlaceSearch } from '../../hooks/queries';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { formatPlaceSubtitle } from '../../lib/format';
import { usePlacesStore } from '../../store/placesStore';

const TYPING_MS = 300;

const hasId = (place: Place): place is ForumPlace => place.id !== undefined;

interface CitySearchProps {
  onPick: (place: ForumPlace) => void;
}

/** The favorite cities, or what was found once something is typed. */
function CitySearch({ onPick }: CitySearchProps): ReactElement {
  const t = useT();
  const text = usePageT().forum.city;
  const [query, setQuery] = useState('');
  const wanted = useDebouncedValue(query, TYPING_MS);
  const search = usePlaceSearch(wanted);
  const favorites = usePlacesStore(state => state.favorites);
  const isTyping = query.trim() !== '';
  const places = isTyping ? (search.data ?? []).filter(hasId) : favorites;
  return (
    <div className="grid gap-4">
      <TextField
        label={text.label}
        value={query}
        autoComplete="off"
        onChange={event => setQuery(event.target.value)}
      />
      <ul className="grid">
        {places.map(place => (
          <li key={place.id}>
            <button
              type="button"
              onClick={() => onPick(place)}
              className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md px-2 text-left hover:bg-sunken focus-visible:outline-2 focus-visible:outline-accent">
              <Icon name="location" size={20} className="shrink-0 text-text-secondary" />
              <span className="grid min-w-0">
                <span className="truncate font-medium">{place.name}</span>
                <span className="truncate text-sm text-text-secondary">
                  {formatPlaceSubtitle(place)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="text-sm text-text-secondary empty:sr-only">
        {isTyping && search.isError && t.common.somethingWentWrong}
        {isTyping && search.isSuccess && places.length === 0 && text.none}
      </p>
    </div>
  );
}

interface CityFieldProps {
  value: ForumPlace | null;
  onChange: (place: ForumPlace | null) => void;
}

/** One city, whose weather the conversation shows. */
export function CityField({ value, onChange }: CityFieldProps): ReactElement {
  const t = usePageT();
  const text = t.forum.city;
  const labelId = useId();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div role="group" aria-labelledby={labelId} className="grid justify-items-start gap-2">
      <p id={labelId} className="text-sm font-medium">
        {text.title}
      </p>
      {value ? (
        <div className="flex max-w-full items-center gap-1 rounded-full bg-accent-soft pl-4 text-sm font-medium text-accent">
          <Icon name="location" size={16} className="shrink-0" />
          <span className="min-w-0 truncate">{value.name}</span>
          <IconButton label={text.remove} onClick={() => onChange(null)}>
            <Icon name="close" size={16} />
          </IconButton>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => setIsOpen(true)}>
          <Icon name="location" size={18} />
          {text.add}
        </Button>
      )}
      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        title={text.title}
        closeLabel={t.account.cancel}
        hasSearch>
        <CitySearch
          onPick={place => {
            onChange(place);
            setIsOpen(false);
          }}
        />
      </Dialog>
    </div>
  );
}
