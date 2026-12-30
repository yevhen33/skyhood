import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { classNames, FOCUS_RING } from '@skyhood/ui';

export interface LinkedCity {
  id: number;
  name: string;
}

export function CityLinks({ cities }: { cities: readonly LinkedCity[] }): ReactElement {
  return (
    <ul className="flex flex-wrap gap-2">
      {cities.map(({ id, name }) => (
        <li key={id}>
          <Link
            to={`/search/${id}`}
            className={classNames(
              'inline-flex min-h-11 md:min-h-10 items-center rounded-full border border-border px-4 text-sm transition-colors hover:bg-sunken',
              FOCUS_RING
            )}>
            {name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
