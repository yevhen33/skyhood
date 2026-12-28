import type { ReactElement } from 'react';
import { LISTED_CITIES, listedCityName, type ListedCity } from '../../config/cities';
import { useLanguage } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { Disclosure } from '../Disclosure/Disclosure';
import { CityLinks } from './CityLinks';

const isUkrainian = (city: ListedCity) => city[4] === 'UA';

/** Every listed city, closed until asked for: people search, search engines follow the links. */
export default function AllCities(): ReactElement {
  const text = usePageT().otherCities;
  const language = useLanguage();
  const groups = [
    { title: text.ukraine, cities: LISTED_CITIES.filter(isUkrainian) },
    { title: text.world, cities: LISTED_CITIES.filter(city => !isUkrainian(city)) }
  ];

  return (
    <Disclosure id="all-cities" title={text.all} titleId="all-cities-title">
      <div className="grid gap-6">
        {groups.map(({ title, cities }) => (
          <section key={title} aria-label={title}>
            <h2 className="pb-3 text-sm font-medium text-text-muted">{title}</h2>
            <CityLinks
              cities={cities
                .map(city => ({ id: city[0], name: listedCityName(city, language) }))
                .sort((a, b) => a.name.localeCompare(b.name, language))}
            />
          </section>
        ))}
      </div>
    </Disclosure>
  );
}
