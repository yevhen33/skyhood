import { useLayoutEffect, useRef, type ReactElement } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  Button,
  buttonClassName,
  CARD,
  classNames,
  FOCUS_RING,
  Select,
  TEXT_LINK
} from '@skyhood/ui';
import { EventItem } from '../../components/NewsEvents/EventItem';
import { ErrorState } from '../../components/ErrorState/ErrorState';
import { Notice } from '../../components/Notice/Notice';
import { TextPage } from '../../components/TextPage/TextPage';
import { useNews } from '../../hooks/useNews';
import { useNow } from '../../hooks/useNow';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useLanguage, useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import type { Place } from '../../api/types';
import { formatTimeAgo } from '../../lib/format';
import { withDistance } from '../../lib/nearby';
import { formatDistance } from '../../lib/units';
import { useUnits } from '../../store/unitsStore';
import type { NewsEvent, NewsResponse, NewsSection, NewsSource } from '../../lib/newsSchema';
import { DroughtCard } from './DroughtCard';
import { EnsoCard } from './EnsoCard';
import { Posts, SectionNews } from './SectionNews';
import { useNewsPlace, MY_LOCATION } from './useNewsPlace';

type EventType = NewsEvent['type'];

const TYPES = [
  'earthquake',
  'storm',
  'flood',
  'wildfire',
  'volcano'
] as const satisfies readonly EventType[];

const SOURCE_OF: Record<EventType, NewsSource> = {
  earthquake: 'earthquakes',
  storm: 'stormsAndVolcanoes',
  flood: 'gdacs',
  wildfire: 'gdacs',
  volcano: 'stormsAndVolcanoes'
};

/** Kilometres. */
const RADII = [500, 1000, 3000];
const DEFAULT_RADIUS = 1000;

/** Of all sections, above the events. */
const LATEST_POSTS = 3;

/** The address with one filter changed and the others kept. */
function withParam(params: URLSearchParams, name: string, value: string | undefined): string {
  const next = new URLSearchParams(params);
  if (value === undefined) next.delete(name);
  else next.set(name, value);
  // A type of event and a section of other news leave each other out.
  if (name === 'type') next.delete('section');
  if (name === 'section') next.delete('type');
  // Only "near" gives the radius a meaning.
  if (!next.has('near')) next.delete('radius');
  // Not `size`, which Safari 16 doesn't have.
  const query = next.toString();
  return query ? `/news?${query}` : '/news';
}

interface FilterProps {
  type: EventType | undefined;
  section: NewsSection | undefined;
  sections: NewsSection[];
}

/** Links rather than buttons: the filter is part of the address, so it can be shared. */
function Filter({ type: activeType, section, sections }: FilterProps): ReactElement {
  const [params] = useSearchParams();
  const text = usePageT().news;
  const language = useLanguage();
  const pills = [
    ...[undefined, ...TYPES].map(type => ({
      key: type ?? 'all',
      to: withParam(params, 'type', type),
      label: text.filters[type ?? 'all'],
      isActive: !section && type === activeType
    })),
    ...sections.map(({ slug, names }) => ({
      key: `section-${slug}`,
      to: withParam(params, 'section', slug),
      label: names[language],
      isActive: slug === section?.slug
    }))
  ];
  const activeKey = pills.find(({ isActive }) => isActive)?.key;
  const navRef = useRef<HTMLElement>(null);
  // On a phone the sections are past the edge: whoever opens a link to one sees which it is.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const pill = nav?.querySelector('[aria-current]');
    if (!nav || !pill) return;
    const [outer, inner] = [nav.getBoundingClientRect(), pill.getBoundingClientRect()];
    if (inner.left < outer.left || inner.right > outer.right)
      nav.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2;
  }, [activeKey]);
  return (
    <nav
      ref={navRef}
      aria-label={text.filterLabel}
      // Room for the focus rings, which the scroll container would cut off.
      className="-mx-4 -my-1 overflow-x-auto px-4 py-1 font-sans [scrollbar-width:none]">
      <ul className="flex gap-2 md:flex-wrap">
        {pills.map(({ key, to, label, isActive }) => (
          <li key={key} className="shrink-0">
            <Link
              to={to}
              replace
              preventScrollReset
              aria-current={isActive ? 'page' : undefined}
              className={classNames(
                'flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors md:min-h-10',
                isActive
                  ? 'border-transparent bg-primary text-on-primary'
                  : 'border-border bg-card text-text hover:bg-sunken',
                FOCUS_RING
              )}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function EventsSkeleton(): ReactElement {
  const text = usePageT().news;
  return (
    <div className={classNames(CARD, 'px-5 py-2 md:px-6')} data-loading>
      <p role="status" className="sr-only">
        {text.loading}
      </p>
      <div aria-hidden="true">
        {[0, 1, 2, 3, 4].map(index => (
          <div key={index} className="flex h-25 items-center gap-4">
            <span className="size-11 shrink-0 rounded-full bg-track" />
            <span className="grid flex-1 gap-2">
              <span className="h-4 w-2/5 rounded-full bg-track" />
              <span className="h-3.5 w-2/5 rounded-full bg-track" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface EventsProps {
  news: NewsResponse;
  type: EventType | undefined;
  /** Only events around it; undefined: worldwide. */
  place: Place | undefined;
  radius: number;
}

function Events({ news, type, place, radius }: EventsProps): ReactElement {
  const t = useT();
  const units = useUnits();
  const [params] = useSearchParams();
  const text = usePageT().news;
  const now = useNow(60_000);
  const ofType = news.events.filter(event => !type || event.type === type);
  const events = place
    ? withDistance(ofType, place).filter(({ distance }) => distance <= radius)
    : ofType.map(event => ({ event, distance: undefined }));
  const missing = news.unavailable.filter(source =>
    type ? source === SOURCE_OF[type] : source !== 'enso'
  );
  return (
    <>
      {missing.length > 0 && (
        <Notice
          icon="info"
          title={text.missingTitle}
          text={missing.map(source => text.missing[source]).join(' ')}
        />
      )}
      {events.length > 0 ? (
        <ul className={classNames(CARD, 'divide-y divide-border px-5 md:px-6')}>
          {events.map(({ event, distance }) => (
            <EventItem key={event.id} event={event} distance={distance} />
          ))}
        </ul>
      ) : (
        // With a source missing, nobody knows whether there are any.
        missing.length === 0 && (
          <div
            className={classNames(
              CARD,
              'grid justify-items-center gap-4 p-6 text-center text-text-secondary'
            )}>
            <p>
              {place
                ? text.nothingNear(
                    formatDistance(radius, units, t),
                    place.name || t.current.yourLocation
                  )
                : text.none[type ?? 'all']}
            </p>
            {place && (
              <Link
                to={withParam(params, 'near', undefined)}
                replace
                preventScrollReset
                className={buttonClassName('secondary')}>
                {text.showWorldwide}
              </Link>
            )}
          </div>
        )
      )}
      <p className="text-sm text-text-muted">
        {text.updated(formatTimeAgo(Date.parse(news.updatedAt), now.getTime(), t))}
      </p>
    </>
  );
}

/** Their license asks for a link and a note of what we changed. */
function GdacsCredit(): ReactElement {
  const t = useT();
  const text = usePageT().news.gdacs;
  const link = (href: string, label: string) => (
    <a href={href} target="_blank" rel="noreferrer" className={TEXT_LINK}>
      {label}
      <span className="sr-only">{t.common.opensInNewTab}</span>
    </a>
  );
  return (
    <p>
      {text.lead} {link('https://www.gdacs.org/', 'GDACS')}, {text.license}{' '}
      {link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. {text.changes}
    </p>
  );
}

export default function NewsPage(): ReactElement {
  const t = useT();
  const text = usePageT().news;
  usePageMeta(text.meta.title, text.meta.description);
  const navigate = useNavigate();
  const units = useUnits();
  const [params] = useSearchParams();
  const near = params.get('near');
  const { place, isLoading, locationProblem, locate, isLocationKnown, cities } = useNewsPlace(near);
  const radius = RADII.find(km => km === Number(params.get('radius'))) ?? DEFAULT_RADIUS;
  const change = (name: string, value: string | undefined) =>
    void navigate(withParam(params, name, value), { replace: true, preventScrollReset: true });
  const type = TYPES.find(option => option === params.get('type'));
  const { data: news, isError, refetch, fetchStatus } = useNews();
  const language = useLanguage();
  const sections = news?.sections ?? [];
  const section = sections.find(({ slug }) => slug === params.get('section'));
  const latest = (news?.posts ?? []).slice(0, LATEST_POSTS);

  let content = <EventsSkeleton />;
  if (news && section) {
    content = <SectionNews news={news} section={section.slug} name={section.names[language]} />;
  } else if (locationProblem) {
    const { reason } = locationProblem;
    content = (
      <Notice
        icon="location"
        title={reason ? t.geolocation[reason] : text.locationTitle}
        text={text.locationText}
        action={
          <Button variant="secondary" onClick={() => void locate()}>
            {reason ? t.common.tryAgain : t.search.myLocation}
          </Button>
        }
      />
    );
  } else if (news && !isLoading) {
    content = <Events news={news} type={type} place={place} radius={radius} />;
  } else if (isError) {
    content = (
      <ErrorState
        title={text.failedTitle}
        message={text.failedText}
        onRetry={() => void refetch()}
      />
    );
  } else if (fetchStatus === 'paused') {
    content = <ErrorState title={t.common.offlineTitle} message={text.offline} />;
  }

  return (
    <TextPage title={text.title} lead={text.lead}>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        <section aria-label={text.eventsLabel} className="grid grid-cols-1 gap-4">
          <Filter type={type} section={section} sections={sections} />
          {!type && !section && !near && latest.length > 0 && (
            <Posts posts={latest} title={text.latestTitle} />
          )}
          {!section && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label={text.where}
                value={near === MY_LOCATION || place ? (near ?? '') : ''}
                onChange={({ target }) => {
                  change('near', target.value || undefined);
                  // The click that asks for it: opening the page never does.
                  if (target.value === MY_LOCATION && !isLocationKnown) void locate();
                }}>
                <option value="">{text.worldwide}</option>
                <option value={MY_LOCATION}>{t.search.myLocation}</option>
                {cities.map(city => (
                  <option key={city.id} value={city.id}>
                    {[city.name, city.country].filter(Boolean).join(', ')}
                  </option>
                ))}
              </Select>
              {(place || near === MY_LOCATION) && (
                <Select
                  label={text.radius}
                  value={radius}
                  onChange={({ target }) => change('radius', target.value)}>
                  {RADII.map(km => (
                    <option key={km} value={km}>
                      {formatDistance(km, units, t)}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          )}
          {content}
        </section>
        <div className="grid grid-cols-1 gap-6">
          {news?.enso && <EnsoCard enso={news.enso} />}
          {news?.droughts && news.droughts.length > 0 && <DroughtCard droughts={news.droughts} />}
          <div className="grid gap-2 text-sm text-text-muted">
            <p>{text.notWarning}</p>
            <p>{text.sources}</p>
            <GdacsCredit />
          </div>
        </div>
      </div>
    </TextPage>
  );
}
