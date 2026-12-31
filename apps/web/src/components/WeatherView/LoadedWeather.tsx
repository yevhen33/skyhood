import { lazy, Suspense, useState, type ReactElement, type ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Button } from '@skyhood/ui';
import type { CurrentWeather, Forecast, Place } from '../../api/types';
import { lazyModules } from '../../app/routeModules';
import { useAirQuality } from '../../hooks/queries';
import { useMediaQuery, WIDE_QUERY } from '../../hooks/useMediaQuery';
import { useNews } from '../../hooks/useNews';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useUsualTemperature } from '../../hooks/useUsualTemperature';
import { isForumEnabled } from '../../lib/accounts';
import { getAdvice } from '../../lib/advice';
import { conditionsAt } from '../../lib/conditions';
import { formatTime, formatTimeAgo, localDateTimeInTimeZone } from '../../lib/format';
import { remainingDays, upcomingHours } from '../../lib/hourly';
import { aqiScaleFor } from '../../lib/indices';
import { reportError } from '../../lib/monitoring';
import { eventsInReach } from '../../lib/nearby';
import { bestTimeOutside, describeBestTime } from '../../lib/outside';
import {
  describeOutlook,
  hasRainMissed,
  precipitationOutlook,
  SHOWN_PROBABILITY
} from '../../lib/precipitation';
import { skyTime, skyUrl } from '../../lib/sky';
import { compareWithUsual } from '../../lib/usual';
import { describeWeatherCode } from '../../lib/weatherCode';
import { useUnits } from '../../store/unitsStore';
import { useT } from '../../i18n';
import { RainMapCard } from '../RainMap/RainMapCard';
import { UsualDialog } from '../UsualDialog/UsualDialog';
import { AirCard } from './AirCard';
import { DaysCard } from './DaysCard';
import { DetailsCard } from './DetailsCard';
import { GeomagneticCard } from './GeomagneticCard';
import { HoursCard } from './HoursCard';
import { NowPanel } from './NowPanel';
import { SunCard } from './SunCard';
import { WeatherTop } from './WeatherTop';

const NearbyNews = lazy(lazyModules.nearbyNews);
const ForumWeek = lazy(lazyModules.forumWeek);
const OtherCities = lazy(lazyModules.otherCities);

interface FreshnessProps {
  current: CurrentWeather;
  /** The weather shown is from the forecast: the measured one is too old. */
  isForecast: boolean;
  /** When the data was fetched (ms since epoch). */
  updatedAt: number;
  now: Date;
  isRefreshing: boolean;
  /** The last background refresh failed; the data shown is older than it should be. */
  refreshFailed: boolean;
  onRefresh: () => void;
}

function Freshness({
  current,
  isForecast,
  updatedAt,
  now,
  isRefreshing,
  refreshFailed,
  onRefresh
}: FreshnessProps): ReactElement {
  const t = useT();
  const isOnline = useOnlineStatus();
  const ago = formatTimeAgo(updatedAt, now.getTime(), t);
  let freshness = t.current.updated(ago);
  if (!isOnline) freshness = t.current.offline(ago);
  else if (isRefreshing) freshness = t.current.updating;
  else if (refreshFailed) freshness = t.current.refreshFailed(ago);

  const time = formatTime(current.time);
  return (
    <div className="flex flex-wrap items-center gap-x-1 font-sans text-sm text-text-muted lg:order-6 lg:col-span-2">
      <p>
        {isForecast ? t.current.forecastFor(time) : t.current.conditionsAsOf(time)} · {freshness}
      </p>
      <Button
        variant="text"
        className="max-md:-ml-3"
        aria-disabled={isRefreshing || undefined}
        onClick={() => {
          if (!isRefreshing) onRefresh();
        }}>
        {t.current.refresh}
      </Button>
    </div>
  );
}

interface LoadedWeatherProps {
  place: Place;
  forecast: Forecast;
  now: Date;
  notice?: ReactNode;
  /** When the data was fetched (ms since epoch). */
  updatedAt: number;
  isRefreshing: boolean;
  refreshFailed: boolean;
  onRefresh: () => void;
}

/**
 * The weather screen with data. A separate chunk with everything only it needs: it loads together
 * with the forecast, while the skeleton is on screen.
 */
export default function LoadedWeather({
  place,
  forecast,
  now,
  notice,
  updatedAt,
  isRefreshing,
  refreshFailed,
  onRefresh
}: LoadedWeatherProps): ReactElement {
  const t = useT();
  const units = useUnits();
  const { timezone } = forecast;

  // "Now" comes from the clock, not the fetch: cached data can be hours old. A clock behind
  // the data (wrong device time) falls back to the forecast's own current time.
  const clockNow = localDateTimeInTimeZone(now, timezone);
  const measuredAt = forecast.current.time;
  const localNow = clockNow !== null && clockNow > measuredAt ? clockNow : measuredAt;
  const { current, isForecast } = conditionsAt(forecast, localNow);
  const today = localNow.slice(0, 10);
  const days = remainingDays(forecast.daily, today);
  const hours = upcomingHours(forecast.hourly, localNow);
  const outlook = precipitationOutlook(current.weatherCode, hours, days, localNow);
  // The air can rule out an hour, so the advice waits for it, but not forever.
  const air = useAirQuality(place);
  const bestTime =
    air.data || !air.isFetching
      ? bestTimeOutside({
          current,
          hourly: forecast.hourly,
          air: air.data,
          scale: aqiScaleFor(units),
          units,
          localNow
        })
      : null;
  // Filtered here, so the coordinates stay in the browser.
  const { data: news } = useNews();
  const nearby = eventsInReach(news?.events ?? [], place);
  const { data: usual } = useUsualTemperature(place, today);
  const comparison = compareWithUsual(
    days.find(day => day.date === today)?.tempMax,
    usual,
    units.temperature
  );
  // Another place or day closes the window, so that it can't open there by itself.
  const usualKey = comparison ? `${place.latitude} ${place.longitude} ${today}` : undefined;
  const [usualOpenFor, setUsualOpenFor] = useState<string>();
  const isUsualOpen = usualOpenFor !== undefined && usualOpenFor === usualKey;
  if (usualOpenFor !== undefined && !isUsualOpen) setUsualOpenFor(undefined);
  const time = skyTime(localNow, days[0]?.sunrise ?? '', days[0]?.sunset ?? '', current.isDay);
  const isDryNow = outlook.type === 'dry' || outlook.type === 'dryUntil';
  const hoursAhead = hasRainMissed(current.weatherCode, hours, localNow) ? hours.slice(1) : hours;
  // The card shows lower chances than the outlook counts as rain, so it can't promise a dry day.
  const dryNote = hoursAhead.some(hour => (hour.precipitationProbability ?? 0) >= SHOWN_PROBABILITY)
    ? t.outlook.possibleHours
    : t.outlook.dryHours;

  // Moved in the page, not with CSS: the Tab key has to follow what is on the screen.
  const isWide = useMediaQuery(WIDE_QUERY);
  const rainMap = (
    <RainMapCard
      // Another place starts from its own map.
      key={`${place.latitude} ${place.longitude}`}
      place={place}
      hourly={forecast.hourly}
      now={now}
      timeZone={timezone}
      today={today}
      className="lg:order-3 lg:col-span-2"
    />
  );

  return (
    // The wrappers exist for the sky and the sheet on phones; on desktop all cards share one grid.
    <div className="md:grid md:grid-cols-1 md:gap-6 md:pt-6 md:pb-16 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
      <div className="max-md:relative max-md:isolate max-md:-mx-4 max-md:px-4 max-md:pt-4 max-md:pb-4 md:contents">
        <WeatherTop activeId={place.id} notice={notice} className="lg:order-first lg:col-span-2" />
        <NowPanel
          place={place}
          current={current}
          localNow={localNow}
          time={time}
          outlook={describeOutlook(outlook, today, t)}
          advice={getAdvice(current, hours, units)}
          usualDifference={comparison?.difference}
          onOpenUsual={() => setUsualOpenFor(usualKey)}
        />
      </div>
      <div className="max-md:relative max-md:-mx-4 max-md:grid max-md:grid-cols-1 max-md:gap-4 max-md:rounded-t-lg max-md:bg-bg max-md:px-4 max-md:pt-4 max-md:pb-8 md:contents">
        <HoursCard
          hours={hours}
          current={current}
          localNow={localNow}
          note={isDryNow ? dryNote : describeOutlook(outlook, today, t)}
          advice={bestTime && describeBestTime(bestTime, t)}
          className="lg:order-3 lg:col-span-2"
        />
        {isWide && rainMap}
        {nearby.length > 0 && (
          // An extra: without it the forecast still stands.
          <ErrorBoundary
            fallback={null}
            onError={error => reportError('Failed to show nearby events', error)}>
            <Suspense fallback={null}>
              <NearbyNews
                events={nearby}
                near={String(place.id ?? 'me')}
                className="lg:order-3 lg:col-span-2"
              />
            </Suspense>
          </ErrorBoundary>
        )}
        <DetailsCard current={current} className="lg:order-2" />
        <DaysCard
          days={days}
          cityName={place.id === undefined ? undefined : place.name}
          hourly={forecast.hourly}
          today={today}
          className="lg:order-4 lg:self-start"
        />
        {isForumEnabled() && (
          // Without the forum the forecast still stands.
          <ErrorBoundary
            fallback={null}
            onError={error => reportError('Failed to show the forum', error)}>
            <Suspense fallback={null}>
              <ForumWeek isOutside className="lg:order-3 lg:col-span-2" />
            </Suspense>
          </ErrorBoundary>
        )}
        {!isWide && rainMap}
        <div className="grid gap-4 md:gap-6 lg:order-5 lg:self-start">
          <AirCard place={place} />
          {days[0] && <SunCard day={days[0]} localNow={localNow} />}
          <GeomagneticCard now={now} timeZone={timezone} today={today} />
        </div>
        <Freshness
          current={current}
          isForecast={isForecast}
          updatedAt={updatedAt}
          now={now}
          isRefreshing={isRefreshing}
          refreshFailed={refreshFailed}
          onRefresh={onRefresh}
        />
        <ErrorBoundary
          fallback={null}
          onError={error => reportError('Failed to show other cities', error)}>
          <Suspense fallback={null}>
            <OtherCities place={place} className="lg:order-7 lg:col-span-2" />
          </Suspense>
        </ErrorBoundary>
      </div>
      {comparison && (
        <UsualDialog
          open={isUsualOpen}
          onClose={() => setUsualOpenFor(undefined)}
          comparison={comparison}
          place={place}
          date={today}
          sky={skyUrl(describeWeatherCode(current.weatherCode, t).icon, time, 'wide')}
        />
      )}
    </div>
  );
}
