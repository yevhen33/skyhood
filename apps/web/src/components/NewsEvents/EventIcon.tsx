import type { ReactElement } from 'react';
import type { NewsEvent } from '../../lib/newsSchema';

// Drawn like the ones in Icon, but only this page needs them, so they stay out of the first load.
const PATHS: Record<NewsEvent['type'], ReactElement> = {
  earthquake: <path d="M2.5 12.5h4L9 5l4.5 14 3-8.5 1.5 2h3.5" />,
  storm: (
    <>
      <circle cx="12" cy="12" r="2.5" />
      <path d="M18.5 12a6.5 6.5 0 1 1-6.5-6.5H20.5M5.5 12a6.5 6.5 0 1 1 6.5 6.5H3.5" />
    </>
  ),
  flood: (
    <path d="M3 8.5c2 0 2.5-1.5 4.5-1.5S10 8.5 12 8.5s2.5-1.5 4.5-1.5S19 8.5 21 8.5M3 13c2 0 2.5-1.5 4.5-1.5S10 13 12 13s2.5-1.5 4.5-1.5S19 13 21 13M3 17.5c2 0 2.5-1.5 4.5-1.5s2.5 1.5 4.5 1.5 2.5-1.5 4.5-1.5 2.5 1.5 4.5 1.5" />
  ),
  wildfire: (
    <>
      <path d="M12 21c-3.9 0-6.5-2.6-6.5-6 0-3.5 2.5-5.5 3.5-8.5 1.5 1.5 2 3 2 4.5 1-1 1.5-3 1.5-5.5 3 2 6 5.5 6 9.5 0 3.4-2.6 6-6.5 6Z" />
      <path d="M12 21c-1.7 0-2.8-1.2-2.8-2.7 0-1.6 1.3-2.6 2.8-4.3 1.5 1.7 2.8 2.7 2.8 4.3 0 1.5-1.1 2.7-2.8 2.7Z" />
    </>
  ),
  volcano: (
    <>
      <path d="M3 20.5 9 11h6l6 9.5ZM9 11l1.5 2.5L12 12l1.5 1.5L15 11" />
      <path d="M12 8V3.5M8.5 7.5 7 5M15.5 7.5 17 5" />
    </>
  )
};

export function EventIcon({ type }: { type: NewsEvent['type'] }): ReactElement {
  return (
    <svg
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false">
      {PATHS[type]}
    </svg>
  );
}
