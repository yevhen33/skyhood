import type { ReactElement } from 'react';
import { useCurrentPlace, useIsLocating, useLocate } from '../../hooks/queries';
import { useLocationPermission } from '../../hooks/useLocationPermission';
import { usePageMeta } from '../../hooks/usePageMeta';
import { WeatherSkeleton } from '../../components/WeatherView/WeatherSkeleton';
import { WeatherTop } from '../../components/WeatherView/WeatherTop';
import { WEATHER_PAGE, WeatherView } from '../../components/WeatherView/WeatherView';
import { useT } from '../../i18n';
import { LocationNotice } from './LocationNotice';

export default function HomePage(): ReactElement {
  const t = useT();
  usePageMeta(t.home.meta.title, t.home.meta.description);
  const { data } = useCurrentPlace();
  const locate = useLocate();
  const isLocating = useIsLocating();
  const reason = data?.fallbackReason;

  const permission = useLocationPermission(() => {
    if (reason) void locate();
  });
  // After a refusal the buttons depend on the permission: shown earlier, they would change and move
  // the page.
  const isReady = data !== undefined && (reason !== 'denied' || permission !== undefined);
  const failure = reason && reason !== 'notAsked' ? t.geolocation[reason] : undefined;

  return (
    <>
      <h1 className="sr-only">{t.home.heading}</h1>
      {/* Always mounted, so that the answer to the button is announced; only the title of the
          notice, not its buttons. */}
      <p role="status" className="sr-only">
        {isLocating ? t.home.detecting : failure}
      </p>
      {isReady ? (
        <WeatherView
          place={data.place}
          notice={
            reason && (
              <LocationNotice
                reason={reason}
                source={data.fallbackSource}
                city={data.place.name}
                isBlocked={reason === 'denied' && permission === 'denied'}
                isLocating={isLocating}
                onLocate={() => void locate()}
              />
            )
          }
        />
      ) : (
        <div className={WEATHER_PAGE}>
          <WeatherTop />
          <WeatherSkeleton label={t.home.detecting} />
        </div>
      )}
    </>
  );
}
