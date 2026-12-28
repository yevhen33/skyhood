import { Suspense, type ReactElement, type ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonClassName } from '@skyhood/ui';
import type { Place } from '../../api/types';
import { lazyModules } from '../../app/routeModules';
import { useForecast } from '../../hooks/queries';
import { useNow } from '../../hooks/useNow';
import { toUserMessage } from '../../lib/errorMessages';
import { lazyModule } from '../../lib/lazyModule';
import { FORECAST_DAYS } from '../../lib/weatherUrls';
import { useT } from '../../i18n';
import { ErrorState } from '../ErrorState/ErrorState';
import { WeatherSkeleton } from './WeatherSkeleton';
import { WeatherTop } from './WeatherTop';

const LoadedWeather = lazyModule(lazyModules.loadedWeather);

/** The space around every state of the weather screen. */
export const WEATHER_PAGE = 'grid grid-cols-1 gap-4 pt-4 pb-12 md:gap-6 md:pt-6 md:pb-16';

interface WeatherViewProps {
  place: Place;
  /** A message about this page, above the favorite cities. */
  notice?: ReactNode;
}

/** The weather of a place: the whole screen below the header. */
export function WeatherView({ place, notice }: WeatherViewProps): ReactElement {
  const t = useT();
  const { data, isPending, isError, error, refetch, isFetching, fetchStatus, dataUpdatedAt } =
    useForecast(place, FORECAST_DAYS);
  // Re-check every minute so "now" moves on while the page stays open.
  const now = useNow(60_000);

  const frame = (content: ReactElement) => (
    <div className={WEATHER_PAGE}>
      <WeatherTop activeId={place.id} notice={notice} />
      {content}
    </div>
  );
  const skeleton = frame(<WeatherSkeleton label={t.forecast.loading} />);

  if (data) {
    return (
      <Suspense fallback={skeleton}>
        <LoadedWeather
          place={place}
          forecast={data}
          now={now}
          notice={notice}
          updatedAt={dataUpdatedAt}
          isRefreshing={isFetching}
          // A failed refresh keeps the last good data on screen.
          refreshFailed={isError}
          onRefresh={() => void refetch()}
        />
      </Suspense>
    );
  }
  if (isPending && fetchStatus === 'paused') {
    // Offline, React Query pauses the request instead of failing it.
    return frame(<ErrorState title={t.common.offlineTitle} message={t.forecast.offline} />);
  }
  if (isError) {
    return frame(
      <ErrorState
        title={t.forecast.loadFailed}
        message={toUserMessage(error, t)}
        onRetry={() => void refetch()}
        action={
          <Link to="/search" className={buttonClassName('secondary')}>
            {t.forecast.otherCity}
          </Link>
        }
      />
    );
  }
  return skeleton;
}
