import { useEffect, type ReactElement } from 'react';
import { Link, useParams } from 'react-router';
import { buttonClassName } from '@skyhood/ui';
import { usePlace } from '../../hooks/queries';
import { FORECAST_DAYS } from '../../lib/weatherUrls';
import { usePageMeta } from '../../hooks/usePageMeta';
import { usePlacesStore } from '../../store/placesStore';
import { WeatherSkeleton } from '../../components/WeatherView/WeatherSkeleton';
import { WeatherTop } from '../../components/WeatherView/WeatherTop';
import { WEATHER_PAGE, WeatherView } from '../../components/WeatherView/WeatherView';
import { ErrorState } from '../../components/ErrorState/ErrorState';
import { HttpError } from '../../api/http';
import { toUserMessage } from '../../lib/errorMessages';
import { useT } from '../../i18n';

function parseId(raw: string | undefined): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  return Number(raw);
}

export default function CityPage(): ReactElement {
  const t = useT();
  const text = t.city;
  const id = parseId(useParams().id);
  const { data: place, isPending, isError, error, refetch, fetchStatus } = usePlace(id);
  // Open-Meteo answers 400 to an unknown id. Anything else, such as a rate limit (429), says nothing
  // about the city, and must not take its page out of search engines.
  const isNotFound = error instanceof HttpError && (error.status === 400 || error.status === 404);
  let pageTitle = text.metaTitle;
  let description = text.metaDescription;
  if (id === undefined || isNotFound) {
    pageTitle = text.notFound;
  } else if (place) {
    const placeName = [place.name, place.country].filter(Boolean).join(', ');
    pageTitle = text.weatherIn(place.name);
    description = text.placeDescription(FORECAST_DAYS, placeName);
  }
  usePageMeta(pageTitle, description, { noIndex: id === undefined || isNotFound });

  const addRecent = usePlacesStore(state => state.addRecent);
  useEffect(() => {
    if (place?.id !== undefined) addRecent({ ...place, id: place.id });
  }, [place, addRecent]);

  const searchLink = (
    <Link to="/search" className={buttonClassName('secondary')}>
      {text.backToSearch}
    </Link>
  );

  let content = <WeatherSkeleton label={text.loading} />;
  if (id === undefined) {
    content = <ErrorState title={text.unknown} message={text.invalidLink} action={searchLink} />;
  } else if (isPending && fetchStatus === 'paused') {
    content = <ErrorState title={t.common.offlineTitle} message={text.offline} />;
  } else if (isError) {
    content = (
      <ErrorState
        title={isNotFound ? text.notFound : text.loadFailed}
        message={isNotFound ? text.notFoundMessage : toUserMessage(error, t)}
        onRetry={isNotFound ? undefined : () => void refetch()}
        action={searchLink}
      />
    );
  }

  return (
    <>
      <h1 className="sr-only">{place ? text.weatherIn(place.name) : text.heading}</h1>
      {place ? (
        <WeatherView place={place} />
      ) : (
        <div className={WEATHER_PAGE}>
          <WeatherTop activeId={id} />
          {content}
        </div>
      )}
    </>
  );
}
