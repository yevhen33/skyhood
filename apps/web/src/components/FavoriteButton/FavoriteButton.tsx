import type { ReactElement } from 'react';
import { buttonClassName, classNames } from '@skyhood/ui';
import { useIsFavorite, usePlacesStore, type SavedPlace } from '../../store/placesStore';
import { Icon } from '../Icon/Icon';
import { useT } from '../../i18n';

interface FavoriteButtonProps {
  place: SavedPlace;
}

/** Toggle button: the label stays the same and aria-pressed carries the state. */
export function FavoriteButton({ place }: FavoriteButtonProps): ReactElement {
  const isFavorite = useIsFavorite(place.id);
  const toggleFavorite = usePlacesStore(state => state.toggleFavorite);
  const t = useT();

  return (
    <button
      type="button"
      className={buttonClassName(
        'secondary',
        'shrink-0 border-border bg-sunken max-md:size-11 max-md:px-0'
      )}
      aria-pressed={isFavorite}
      onClick={() => toggleFavorite(place)}>
      <Icon
        name="star"
        size={18}
        className={classNames('shrink-0', isFavorite && 'fill-current')}
      />
      <span className="max-md:sr-only">{t.places.favorite}</span>
    </button>
  );
}
