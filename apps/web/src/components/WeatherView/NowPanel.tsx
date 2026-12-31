import type { ReactElement } from 'react';
import type { CurrentWeather, Place } from '../../api/types';
import type { Advice } from '../../lib/advice';
import type { SkyTime } from '../../lib/sky';
import { describeTemperature, formatTemperature, formatTime } from '../../lib/format';
import { describeWeatherCode } from '../../lib/weatherCode';
import { useUnits } from '../../store/unitsStore';
import { useT } from '../../i18n';
import { CloudHouse } from '../CloudHouse/CloudHouse';
import { FavoriteButton } from '../FavoriteButton/FavoriteButton';
import { ShareButton } from '../ShareButton/ShareButton';
import { Sky } from './Sky';
import { UsualBadge } from './UsualBadge';

interface NowPanelProps {
  place: Place;
  current: CurrentWeather;
  /** Local date and time of the place. */
  localNow: string;
  time: SkyTime;
  /** One sentence about the next rain or snow. */
  outlook: string;
  advice: Advice | null;
  /** How much warmer (or colder, below zero) than usual the day is, if it's worth telling. */
  usualDifference: number | undefined;
  onOpenUsual: () => void;
}

/** Region and country, without a region that only repeats the name ("Kyiv City", "Місто Київ"). */
function placeContext({ name, region, country }: Place): string {
  const ownRegion =
    name && (region?.startsWith(name) || region?.endsWith(` ${name}`)) ? undefined : region;
  return [ownRegion, country].filter(Boolean).join(', ');
}

export function NowPanel({
  place,
  current,
  localNow,
  time,
  outlook,
  advice,
  usualDifference,
  onOpenUsual
}: NowPanelProps): ReactElement {
  const t = useT();
  const unit = useUnits().temperature;
  const { label, icon } = describeWeatherCode(current.weatherCode, t);
  const context = placeContext(place);

  return (
    <section
      aria-labelledby="current-title"
      className="flex flex-col justify-between gap-3 pt-4 font-sans text-text on-sky md:relative md:isolate md:min-h-70.5 md:px-8 md:py-8 xl:px-10">
      <Sky kind={icon} time={time} />
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="current-title" className="font-sans text-2xl wrap-anywhere">
            {place.name || t.current.yourLocation}
          </h2>
          <p className="mt-1 text-sm">
            {context && `${context}, `}
            <span className="max-md:sr-only">{t.current.localTime} </span>
            <span data-testid="local-time">{formatTime(localNow)}</span>
          </p>
          {usualDifference !== undefined && (
            <UsualBadge difference={usualDifference} onOpen={onOpenUsual} />
          )}
        </div>
        {/* One under the other on phones, to leave room for a long name. */}
        <div className="flex shrink-0 gap-2 max-md:flex-col">
          {place.id !== undefined && <FavoriteButton place={{ ...place, id: place.id }} />}
          <ShareButton place={place} />
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex items-center gap-4 md:gap-6">
          <p className="text-display font-light" data-testid="current-temp">
            <span aria-hidden="true">{formatTemperature(current.temperature)}</span>
            <span className="sr-only">{describeTemperature(current.temperature, unit, t)}</span>
          </p>
          <div className="md:max-w-60">
            <p className="font-medium md:text-xl md:font-normal">{label}</p>
            <p className="max-md:text-sm">
              {t.current.feelsLike(formatTemperature(current.feelsLike))}
            </p>
            <p className="max-md:text-sm">{outlook}</p>
          </div>
        </div>
        {advice && (
          <div className="flex flex-[1_1_18rem] items-center justify-between gap-4 rounded-md border border-border bg-sunken px-4 py-2 backdrop-blur-md md:min-h-25 md:max-w-82.5">
            <div>
              <h3 className="font-sans text-xs max-md:sr-only">{t.advice.title}</h3>
              <p className="mt-0.5 font-medium">{t.advice.clothing[advice.clothing]}</p>
              <p className="mt-0.5 text-sm">{t.advice.hints[advice.hint]}</p>
            </div>
            <CloudHouse className="w-14 shrink-0 md:w-18" />
          </div>
        )}
      </div>
    </section>
  );
}
