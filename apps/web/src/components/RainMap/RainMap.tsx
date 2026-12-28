import { useMemo, useState, type ReactElement } from 'react';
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
export default function RainMap({
  place,
  hourly,
  now,
  timeZone,
  today
}: RainMapProps): ReactElement {
  const t = useT();
  const text = usePageT().rainMapScreen;
  const { data, isError, isPaused, isFetching, refetch } = useRainMap();
  const [isOpen, setIsOpen] = useState(false);
  const [shown, setShown] = useState<number>();
  const [hasFailed, setHasFailed] = useState(false);

  // The list can be older than the clock: an hour that is over must not be called "now".
  const currentHour = now.toISOString().slice(0, 13);
  const rain = useMemo(
    () => data && { ...data, hours: data.hours.filter(hour => hour >= currentHour) },
    [data, currentHour]
  );

  // An empty map would promise a dry hour.
  if (!rain || rain.hours.length === 0 || hasFailed) {
    return hasFailed || isError || isPaused || (rain && !isFetching) ? (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p>{t.rainMap.unavailable}</p>
        <Button
          variant="secondary"
          onClick={() => {
            setHasFailed(false);
            void refetch();
          }}>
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
        <MapCanvas
          place={place}
          rain={rain}
          index={index}
          label={text.label(place.name)}
          onShown={setShown}
          onError={() => setHasFailed(true)}
        />
        <button
          type="button"
          aria-label={text.open(time)}
          onClick={() => setIsOpen(true)}
          className={classNames(
            'absolute inset-0 flex cursor-pointer items-start justify-between rounded-md p-2',
            FOCUS_RING
          )}>
          <span className="rounded-full border border-border bg-card px-4 py-2 text-sm font-medium">
            {shown === index ? time : t.common.loading}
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
