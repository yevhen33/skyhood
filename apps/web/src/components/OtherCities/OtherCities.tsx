import type { ReactElement } from 'react';
import { Link, useParams } from 'react-router';
import { Card, TEXT_LINK } from '@skyhood/ui';
import type { Place } from '../../api/types';
import { listedCityName } from '../../config/cities';
import { useLanguage } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { nearbyCities } from '../../lib/nearbyCities';
import { popularCities } from '../SearchBox/popularCities';
import { CityLinks } from './CityLinks';

const MAX_CITIES = 8;
/** With fewer around, the popular ones are more useful. */
const MIN_NEARBY = 3;

interface OtherCitiesProps {
  place: Place;
  className?: string;
}

/** Links to more weather: around a city, or the popular cities on the home page. */
export default function OtherCities({ place, className }: OtherCitiesProps): ReactElement {
  const text = usePageT().otherCities;
  const language = useLanguage();
  // The home page has none, also when a city stands in for the location.
  const isCityPage = useParams().id !== undefined;
  const nearby = !isCityPage ? [] : nearbyCities(place, MAX_CITIES);
  const isNearby = nearby.length >= MIN_NEARBY;
  const cities = isNearby
    ? nearby.map(city => ({ id: city[0], name: listedCityName(city, language) }))
    : popularCities(language)
        .filter(({ id }) => id !== place.id)
        .map(({ id, names }) => ({ id, name: names[language] }));

  return (
    <Card
      title={isNearby ? text.nearby : text.popular}
      note={
        <Link to="/search#all-cities" className={TEXT_LINK}>
          {text.all}
        </Link>
      }
      className={className}>
      <div className="mt-4">
        <CityLinks cities={cities} />
      </div>
    </Card>
  );
}
