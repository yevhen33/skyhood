import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { Button, buttonClassName } from '@skyhood/ui';
import { useCurrentPlace, useRedetectLocation, type CurrentPlace } from '../../hooks/queries';
import { useLocationPermission } from '../../hooks/useLocationPermission';
import { usePageMeta } from '../../hooks/usePageMeta';
import { Notice } from '../../components/Notice/Notice';
import { WeatherSkeleton } from '../../components/WeatherView/WeatherSkeleton';
import { WeatherTop } from '../../components/WeatherView/WeatherTop';
import { WEATHER_PAGE, WeatherView } from '../../components/WeatherView/WeatherView';
import { useT } from '../../i18n';

interface LocationNoticeProps {
  reason: NonNullable<CurrentPlace['fallbackReason']>;
  city: string;
  /** The browser refuses without asking: only its settings can change that. */
  isBlocked: boolean;
  onRetry: () => void;
}

function LocationNotice({ reason, city, isBlocked, onRetry }: LocationNoticeProps): ReactElement {
  const t = useT();
  const canRetry = reason !== 'unsupported' && !isBlocked;
  return (
    <div>
      <Notice
        icon="location"
        title={t.geolocation[reason]}
        text={
          isBlocked ? `${t.home.fallback(city)} ${t.home.allowInSettings}` : t.home.fallback(city)
        }
        action={
          <div className="flex flex-wrap gap-2">
            {canRetry && (
              <Button variant="secondary" onClick={onRetry}>
                {t.common.tryAgain}
              </Button>
            )}
            <Link to="/search" className={buttonClassName('secondary')}>
              {t.home.searchForCity}
            </Link>
          </div>
        }
      />
    </div>
  );
}

export default function HomePage(): ReactElement {
  const t = useT();
  usePageMeta(t.home.meta.title, t.home.meta.description);
  const { data } = useCurrentPlace();
  const redetectLocation = useRedetectLocation();

  const permission = useLocationPermission(() => {
    if (data?.fallbackReason) void redetectLocation();
  });
  // The notice depends on the permission: shown earlier, it would change and move the page.
  const isReady = data !== undefined && (!data.fallbackReason || permission !== undefined);

  return (
    <>
      <h1 className="sr-only">{t.home.heading}</h1>
      {/* Always mounted, so that a fallback after "Detecting your location…" is announced; only
          its title, not the buttons in the notice. */}
      <p role="status" className="sr-only">
        {data?.fallbackReason && t.geolocation[data.fallbackReason]}
      </p>
      {isReady ? (
        <WeatherView
          place={data.place}
          notice={
            data.fallbackReason && (
              <LocationNotice
                reason={data.fallbackReason}
                city={data.place.name}
                isBlocked={data.fallbackReason === 'denied' && permission === 'denied'}
                onRetry={() => void redetectLocation()}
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
