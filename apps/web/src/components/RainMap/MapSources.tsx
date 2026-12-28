import { Fragment, type ReactElement } from 'react';
import { TEXT_LINK } from '@skyhood/ui';
import { useT } from '../../i18n';

const SOURCES = [
  { name: 'Open-Meteo', href: 'https://open-meteo.com/' },
  { name: 'ECMWF', href: 'https://www.ecmwf.int/' },
  { name: 'OpenFreeMap', href: 'https://openfreemap.org/' },
  { name: '©\u00a0OpenMapTiles', href: 'https://openmaptiles.org/' },
  { name: '©\u00a0OpenStreetMap', href: 'https://www.openstreetmap.org/copyright' }
];

/** Required by the licences of the data and of the map. */
export function MapSources(): ReactElement {
  const t = useT();
  return (
    <p className="text-xs text-text-muted">
      {SOURCES.map(({ name, href }, index) => (
        <Fragment key={name}>
          {index > 0 && ' · '}
          <a href={href} target="_blank" rel="noreferrer" className={TEXT_LINK}>
            {name}
            <span className="sr-only">{t.common.opensInNewTab}</span>
          </a>
        </Fragment>
      ))}
    </p>
  );
}
