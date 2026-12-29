import type { ReactElement } from 'react';
import { classNames, FOCUS_RING } from '@skyhood/ui';
import { Icon } from '../../components/Icon/Icon';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import type { NewsEvent } from '../../lib/newsSchema';
import { eventDate, eventPlace, eventTitle } from '../../lib/newsText';
import { formatDistance } from '../../lib/units';
import { useUnits, type Units } from '../../store/unitsStore';
import { EventIcon } from './EventIcon';

function EventPlace({ event, units }: { event: NewsEvent; units: Units }): ReactElement | null {
  const place = eventPlace(event, units, useT(), usePageT().news);
  if (!place) return null;
  if (place.isEnglish) return <span lang="en">{place.text}</span>;
  return (
    <>
      {place.text}
      {place.wind && (
        <>
          , <span className="whitespace-nowrap">{place.wind}</span>
        </>
      )}
    </>
  );
}

interface EventItemProps {
  event: NewsEvent;
  /** From the chosen place, km. */
  distance?: number;
}

/** One event: what, where and when, with a link to its page at the source. */
export function EventItem({ event, distance }: EventItemProps): ReactElement {
  const t = useT();
  const text = usePageT().news;
  const units = useUnits();
  return (
    <li>
      <a
        href={event.url}
        target="_blank"
        rel="noreferrer"
        className={classNames(
          'group -mx-2 flex items-center gap-4 rounded-md px-2 py-4 transition-colors hover:bg-sunken',
          FOCUS_RING
        )}>
        <span
          className={classNames(
            'flex size-11 shrink-0 items-center justify-center rounded-full',
            event.isMajor ? 'bg-primary text-on-primary' : 'bg-sunken text-text-secondary'
          )}>
          <EventIcon type={event.type} />
        </span>
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-0 font-medium wrap-break-word">
              {eventTitle(event, units, t, text)}
            </span>
            {event.isMajor && (
              <span className="rounded-full border border-border-strong px-2 text-xs font-medium">
                {text.major}
              </span>
            )}
          </span>
          <span className="text-sm text-text-secondary">
            <EventPlace event={event} units={units} />
          </span>
          <span className="text-sm text-text-muted">
            <time dateTime={event.time} className="whitespace-nowrap">
              {eventDate(event, t, text)}
            </time>
            {distance !== undefined && (
              <>
                {' · '}
                <span className="whitespace-nowrap">
                  {text.away(formatDistance(distance, units, t))}
                </span>
              </>
            )}
          </span>
          <span className="sr-only">{t.common.opensInNewTab}</span>
        </span>
        <Icon name="chevron" size={16} className="shrink-0 text-text-muted" />
      </a>
    </li>
  );
}
