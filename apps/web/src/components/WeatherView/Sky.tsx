import type { ReactElement } from 'react';
import { skyUrl, type SkyTime } from '../../lib/sky';
import type { WeatherIconKind } from '../../lib/weatherCode';

interface SkyProps {
  kind: WeatherIconKind;
  time: SkyTime;
}

/**
 * The sky behind the current weather: a card on desktop; on phones it starts under the header and
 * ends below the top edge of the sheet with the forecast. Navy stands in for the
 * picture, so the text is readable without it. No fade: on a slow phone it would hold back the largest
 * thing on the screen.
 */
export function Sky({ kind, time }: SkyProps): ReactElement {
  const url = skyUrl(kind, time, 'tall');
  return (
    <div
      data-sky={`${kind} ${time}`}
      aria-hidden="true"
      className="absolute inset-x-0 -top-14 -bottom-5 -z-10 overflow-hidden bg-navy md:inset-0 md:rounded-lg">
      <picture key={url}>
        <source media="(min-width: 48rem)" srcSet={skyUrl(kind, time, 'wide')} />
        <img
          src={url}
          alt=""
          decoding="async"
          fetchPriority="high"
          className="size-full object-cover"
        />
      </picture>
      <div className="absolute inset-0 bg-linear-to-r from-navy/50 via-navy/46 via-72% to-navy/0 md:from-navy/48 md:via-navy/42 md:via-60%" />
      {/* Under the buttons of the header. */}
      <div className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-navy/50 to-navy/0 md:hidden" />
    </div>
  );
}
