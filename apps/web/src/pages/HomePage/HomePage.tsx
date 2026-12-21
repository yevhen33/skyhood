import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { Button, buttonClassName } from '@skyhood/ui';
import { useCurrentPlace, useRedetectLocation, type CurrentPlace } from '../../hooks/queries';
import { useOnLocationAllowed } from '../../hooks/useOnLocationAllowed';
import { usePageMeta } from '../../hooks/usePageMeta';
import { Notice } from '../../components/Notice/Notice';
import { WeatherSkeleton } from '../../components/WeatherView/WeatherSkeleton';
import { WeatherTop } from '../../components/WeatherView/WeatherTop';
import { WEATHER_PAGE, WeatherView } from '../../components/WeatherView/WeatherView';
import { useT } from '../../i18n';

interface LocationNoticeProps {
  reason: NonNullable<CurrentPlace['fallbackReason']>;
  city: string;
  onRetry: () => void;
}

function LocationNotice({ reason, city, onRetry }: LocationNoticeProps): ReactElement {
  const t = useT();
  // Asking again only helps when the browser tried: a denied permission is picked up on its own.
  const canRetry = reason === 'timeout' || reason === 'unavailable';
  return (
    <div>
      <Notice
        icon="location"
        title={t.geolocation[reason]}
        text={t.home.fallback(city)}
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

  useOnLocationAllowed(data?.fallbackReason !== undefined, () => void redetectLocation());

  return (
    <>
      <h1 className="sr-only">{t.home.heading}</h1>
      {/* Always mounted, so that a fallback after "Detecting your location…" is announced; only
          its title, not the buttons in the notice. */}
      <p role="status" className="sr-only">
        {data?.fallbackReason && t.geolocation[data.fallbackReason]}
      </p>
      {data ? (
        <WeatherView
          place={data.place}
          notice={
            data.fallbackReason && (
              <LocationNotice
                reason={data.fallbackReason}
                city={data.place.name}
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
