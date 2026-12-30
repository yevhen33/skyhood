import type { ReactElement } from 'react';
import { buttonClassName } from '@skyhood/ui';
import type { Place } from '../../api/types';
import { APP_NAME } from '../../config/pageHead';
import { localizedPath } from '../../config/languagePaths';
import { sharedCityPath } from '../../config/sharedLinks';
import { useShare } from '../../hooks/useShare';
import { useLanguage, useT } from '../../i18n';
import { Icon } from '../Icon/Icon';
import { CopyMessage } from './CopyMessage';

interface ShareButtonProps {
  place: Pick<Place, 'id' | 'name'>;
}

/** Opens the system's share sheet, or copies the link where there is none. */
export function ShareButton({ place }: ShareButtonProps): ReactElement {
  const t = useT();
  const language = useLanguage();

  // A place without an id is where the person is right now: neither the link nor the text names it.
  const path =
    place.id === undefined ? localizedPath('/', language) : sharedCityPath(place.id, language);
  const url = new URL(path, window.location.origin).href;
  const title = place.id !== undefined ? t.city.weatherIn(place.name) : APP_NAME;

  const [copyState, share] = useShare(title, url);

  return (
    <>
      <button
        type="button"
        aria-label={t.places.share}
        title={t.places.share}
        className={buttonClassName(
          'secondary',
          'size-11 md:size-10 shrink-0 border-border bg-sunken px-0!'
        )}
        onClick={() => void share()}>
        <Icon name={copyState === 'copied' ? 'check' : 'share'} size={18} className="shrink-0" />
      </button>
      <CopyMessage state={copyState} />
    </>
  );
}
