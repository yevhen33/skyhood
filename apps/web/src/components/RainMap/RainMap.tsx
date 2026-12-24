import { useState, type ReactElement } from 'react';
import { Button, FOCUS_RING, classNames } from '@skyhood/ui';
import { useRainMap } from '../../hooks/useRainMap';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { localRainHour, rainHourLabel, wettestHour } from '../../lib/rainHours';
import { Icon } from '../Icon/Icon';
import { MapCanvas } from './MapCanvas';
import { MapSources } from './MapSources';
import type { RainMapProps } from './RainMapCard';
import { RainMapScreen } from './RainMapScreen';

/** A still map of the wettest hour of the next day; a click opens the whole map. */
export default function RainMap({ place, hourly, timeZone, today }: RainMapProps): ReactElement {
  const t = useT();
  const text = usePageT().rainMapScreen;
  const { data: rain, isError, isPaused, refetch } = useRainMap();
  const [isOpen, setIsOpen] = useState(false);

  if (!rain) {
    return isError || isPaused ? (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p>{t.rainMap.unavailable}</p>
        <Button variant="secondary" onClick={() => void refetch()}>
          {t.common.tryAgain}
        </Button>
      </div>
    ) : (
      <p role="status" className="text-text-muted">
        {t.common.loading}
      </p>
    );
  }

  const localHours = rain.hours.map(hour => localRainHour(hour, timeZone));
  const index = wettestHour(localHours, hourly);
  const time = index === 0 ? text.now : rainHourLabel(localHours[index] ?? '', today, t);
  return (
    <div className="flex h-full flex-col gap-2">
      <div className="relative flex-1 overflow-hidden rounded-md">
        <MapCanvas place={place} rain={rain} index={index} label={text.label(place.name)} />
        <button
          type="button"
          aria-label={text.open(time)}
          onClick={() => setIsOpen(true)}
          className={classNames(
            'absolute inset-0 flex cursor-pointer items-start justify-between rounded-md p-2',
            FOCUS_RING
          )}>
          <span className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium">
            {time}
          </span>
          <span className="grid size-11 place-items-center rounded-full border border-border bg-card">
            <Icon name="expand" size={20} />
          </span>
        </button>
      </div>
      <MapSources />
      {isOpen && (
        <RainMapScreen
          place={place}
          rain={rain}
          localHours={localHours}
          today={today}
          initialIndex={index}
          onClose={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
