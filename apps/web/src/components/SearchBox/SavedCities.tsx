import { useLayoutEffect, useRef, type ReactElement, type ReactNode, type RefObject } from 'react';
import { Link } from 'react-router';
import { Button, classNames, FOCUS_RING, IconButton } from '@skyhood/ui';
import { useCityTemperatures } from '../../hooks/queries';
import { useLanguage, useT } from '../../i18n';
import { formatPlaceSubtitle, formatTemperature } from '../../lib/format';
import { usePlacesStore, useSavedPlaces, type SavedPlace } from '../../store/placesStore';
import { Icon, type IconName } from '../Icon/Icon';
import { popularCities } from './popularCities';

interface PlaceTextProps {
  place: Pick<SavedPlace, 'name' | 'region' | 'country'>;
}

export function PlaceText({ place }: PlaceTextProps): ReactElement {
  return (
    <span className="grid min-w-0 flex-1 text-left">
      <span className="truncate text-base">{place.name}</span>
      <span className="truncate text-xs text-text-muted">{formatPlaceSubtitle(place)}</span>
    </span>
  );
}

interface CityLinkProps {
  place: Pick<SavedPlace, 'id' | 'name' | 'region' | 'country'>;
  icon: IconName;
  iconClassName: string;
  temperature?: number;
  onSelect: () => void;
}

function CityLink({
  place,
  icon,
  iconClassName,
  temperature,
  onSelect
}: CityLinkProps): ReactElement {
  return (
    <Link
      to={`/search/${place.id}`}
      onClick={onSelect}
      className={classNames(
        '-mx-2 flex min-h-14 items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-sunken',
        FOCUS_RING
      )}>
      <Icon name={icon} size={20} className={classNames('shrink-0', iconClassName)} />
      <PlaceText place={place} />
      {temperature !== undefined && (
        <span className="text-base font-medium">{formatTemperature(temperature)}</span>
      )}
    </Link>
  );
}

interface CityListProps {
  title: string;
  places: SavedPlace[];
  icon: IconName;
  iconClassName: string;
  action: ReactNode;
  onSelect: () => void;
}

function CityList({
  title,
  places,
  icon,
  iconClassName,
  action,
  onSelect
}: CityListProps): ReactElement {
  const temperatures = useCityTemperatures(places);
  return (
    <section aria-label={title}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-medium text-text-muted">{title}</h2>
        {action}
      </div>
      <ul>
        {places.map(place => (
          <li key={place.id}>
            <CityLink
              place={place}
              icon={icon}
              iconClassName={iconClassName}
              temperature={temperatures.get(place.id)}
              onSelect={onSelect}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

interface FavoritesEditorProps {
  doneRef: RefObject<HTMLButtonElement | null>;
  onDone: () => void;
}

/** Reorder or remove favorites. A removed one can be put back from the toast. */
export function FavoritesEditor({ doneRef, onDone }: FavoritesEditorProps): ReactElement {
  const t = useT();
  const favorites = useSavedPlaces('favorites');
  const moveFavorite = usePlacesStore(state => state.moveFavorite);
  const removeFavorite = usePlacesStore(state => state.removeFavorite);
  const listRef = useRef<HTMLUListElement>(null);
  // React moves a city down by moving its own row, and moving a node drops the focus inside it.
  const movedRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const moved = movedRef.current;
    movedRef.current = null;
    if (!moved) return;
    listRef.current?.querySelector<HTMLButtonElement>(`[data-move="${moved}"]`)?.focus();
  }, [favorites]);
  const move = (id: number, direction: -1 | 1) => {
    movedRef.current = `${id}:${direction}`;
    moveFavorite(id, direction);
  };

  return (
    <section aria-label={t.places.favoriteCities}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-medium">{t.places.favoriteCities}</h2>
        <Button ref={doneRef} variant="text" className="-mr-3" onClick={onDone}>
          {t.common.done}
        </Button>
      </div>
      <ul ref={listRef}>
        {favorites.map((place, index) => {
          const isFirst = index === 0;
          const isLast = index === favorites.length - 1;
          return (
            <li key={place.id} className="flex min-h-14 items-center">
              <PlaceText place={place} />
              {/* aria-disabled keeps the focus when a city reaches the end of the list. */}
              <IconButton
                label={t.places.moveUp(place.name)}
                aria-disabled={isFirst || undefined}
                data-move={`${place.id}:-1`}
                onClick={() => move(place.id, -1)}>
                <Icon name="chevron-up" size={20} />
              </IconButton>
              <IconButton
                label={t.places.moveDown(place.name)}
                aria-disabled={isLast || undefined}
                data-move={`${place.id}:1`}
                onClick={() => move(place.id, 1)}>
                <Icon name="chevron-down" size={20} />
              </IconButton>
              <IconButton
                label={t.places.remove(place.name)}
                className="text-danger"
                onClick={() => {
                  removeFavorite(place.id);
                  // The button is about to disappear together with the focus on it.
                  if (favorites.length === 1) onDone();
                  else doneRef.current?.focus();
                }}>
                <Icon name="close" size={20} />
              </IconButton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface PopularCitiesProps {
  onSelect: () => void;
}

function PopularCities({ onSelect }: PopularCitiesProps): ReactElement {
  const t = useT();
  const language = useLanguage();
  const countryNames = new Intl.DisplayNames(t.locale, { type: 'region' });
  return (
    <section aria-label={t.places.popular}>
      <h2 className="text-sm font-medium text-text-muted">{t.places.popular}</h2>
      <ul>
        {popularCities(language).map(({ id, names, country }) => (
          <li key={id}>
            <CityLink
              place={{ id, name: names[language], country: countryNames.of(country) }}
              icon="location"
              iconClassName="text-text-secondary"
              onSelect={onSelect}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

interface SavedCitiesProps {
  editRef: RefObject<HTMLButtonElement | null>;
  onEdit: () => void;
  onSelect: () => void;
}

/** Favorites and recently viewed cities, or popular ones, shown before anything is typed. */
export function SavedCities({ editRef, onEdit, onSelect }: SavedCitiesProps): ReactElement {
  const t = useT();
  const favorites = useSavedPlaces('favorites');
  const recents = useSavedPlaces('recents');
  const clearRecents = usePlacesStore(state => state.clearRecents);
  // A favorite is already in the list above.
  const otherRecents = recents.filter(recent => !favorites.some(({ id }) => id === recent.id));

  if (favorites.length === 0 && recents.length === 0) return <PopularCities onSelect={onSelect} />;

  return (
    <>
      {favorites.length > 0 && (
        <CityList
          title={t.places.favoriteCities}
          places={favorites}
          icon="star"
          iconClassName="fill-current text-sun"
          onSelect={onSelect}
          action={
            <Button ref={editRef} variant="text" className="-mr-3" onClick={onEdit}>
              {t.places.edit}
            </Button>
          }
        />
      )}
      {otherRecents.length > 0 && (
        <CityList
          title={t.places.recent}
          places={otherRecents}
          icon="search"
          iconClassName="text-text-secondary"
          onSelect={onSelect}
          action={
            <Button variant="text" className="-mr-3" onClick={clearRecents}>
              {t.places.clear}
            </Button>
          }
        />
      )}
    </>
  );
}
