import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { classNames, FOCUS_RING, TextField } from '@skyhood/ui';
import { MAX_ALERT_PLACES, type AlertCity, type AlertSettings } from '../../api/alerts';
import { MIN_SEARCH_LENGTH } from '../../api/openMeteo';
import type { Place } from '../../api/types';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { usePlaceSearch } from '../../hooks/queries';
import type { AlertsChange } from '../../hooks/useAlerts';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { formatPlaceSubtitle, formatTemperature } from '../../lib/format';
import { hiddenAlertCities, saveHiddenAlertCities } from '../../lib/hiddenAlertCities';
import { formatWindSpeed, fromCelsius, fromMetresPerSecond } from '../../lib/units';
import { ALERT_KINDS, HEAT, type AlertKind } from '../../lib/weatherAlerts';
import { STRONG_GUSTS } from '../../lib/weatherLimits';
import { useSavedPlaces } from '../../store/placesStore';
import { useUnitsStore } from '../../store/unitsStore';
import { SwipeRow } from './SwipeRow';
import { SwitchLine, SwitchRow } from './SwitchRow';

interface PanelProps {
  settings: AlertSettings;
  onChange: (change: AlertsChange) => void;
}

const KIND_ICONS: Record<AlertKind, IconName> = {
  storm: 'storm',
  wind: 'wind',
  heat: 'uv',
  frost: 'frost',
  rain: 'umbrella'
};

export function AlertKindsPanel({ settings, onChange }: PanelProps): ReactElement {
  const t = useT();
  const text = usePageT().account.alerts;
  const units = useUnitsStore();
  const gusts = Math.round(fromMetresPerSecond(STRONG_GUSTS, units.windSpeed));
  const hints: Record<AlertKind, string> = {
    ...text.kindHints,
    wind: text.kindHints.wind(formatWindSpeed(gusts, units, t)),
    heat: text.kindHints.heat(formatTemperature(fromCelsius(HEAT, units.temperature)))
  };
  return (
    <ul className="divide-y divide-border">
      {ALERT_KINDS.map(kind => (
        <SwitchRow
          key={kind}
          icon={KIND_ICONS[kind]}
          title={text.kinds[kind]}
          hint={hints[kind]}
          checked={settings.kinds.includes(kind)}
          onChange={isOn =>
            // In the same order whatever was turned on first.
            onChange(({ kinds }) => ({
              kinds: ALERT_KINDS.filter(item => (item === kind ? isOn : kinds.includes(item)))
            }))
          }
        />
      ))}
    </ul>
  );
}

type City = AlertCity & Pick<Place, 'region' | 'country'>;

const uniqueCities = (cities: City[]): City[] =>
  [...new Map(cities.toReversed().map(city => [city.id, city])).values()].toReversed();

interface CitySearchProps {
  /** No more cities: only the list is left, in the same place, so a switch in it keeps the focus. */
  isFull: boolean;
  /** What is shown while nothing is typed. */
  children: ReactNode;
  onPick: (city: City) => void;
}

function CitySearch({ isFull, children, onPick }: CitySearchProps): ReactElement {
  const text = usePageT().account.alerts;
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  // The last city was picked here, and the field has gone together with the focus.
  useEffect(() => {
    if (isFull && document.activeElement === document.body) rootRef.current?.focus();
  }, [isFull]);
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 300);
  const isSearching = !isFull && query.trim().length >= MIN_SEARCH_LENGTH;
  const {
    data = [],
    isFetching,
    isError,
    isPlaceholderData,
    fetchStatus
  } = usePlaceSearch(debouncedQuery);
  // Offline, the cities of the last search stay for as long as the new one waits.
  const isOld = isPlaceholderData && fetchStatus === 'paused';
  const results = isSearching && !isOld ? data : [];

  let message: ReactNode = null;
  if (isSearching && results.length === 0) {
    // Paused: there is no connection.
    if (isError || fetchStatus === 'paused') message = text.searchFailed;
    else if (isFetching || debouncedQuery !== query) message = text.searching;
    else message = text.notFound;
  }

  return (
    <div ref={rootRef} tabIndex={-1} className="grid gap-2 outline-none">
      {!isFull && (
        <TextField
          ref={inputRef}
          label={text.search}
          type="search"
          autoComplete="off"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      )}
      <p role="status" className="text-sm text-text-secondary empty:sr-only">
        {message}
      </p>
      {!isSearching && children}
      <ul className="-mx-2 grid">
        {results.map(({ id, name, region, country, latitude, longitude }) => (
          <li key={id ?? `${latitude},${longitude}`}>
            <button
              type="button"
              onClick={() => {
                if (id === undefined) return;
                onPick({ id, name, region, country, latitude, longitude });
                setQuery('');
                // The button disappears together with the focus on it.
                inputRef.current?.focus();
              }}
              className={classNames(
                'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-left transition-colors hover:bg-sunken',
                FOCUS_RING
              )}>
              <Icon name="add" size={20} className="shrink-0 text-text-secondary" />
              <span className="grid min-w-0 flex-1">
                <span className="truncate">{name}</span>
                <span className="truncate text-xs text-text-muted">
                  {formatPlaceSubtitle({ region, country })}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The chosen cities and the saved ones. A city turned off stays in the list until it is closed. */
export function AlertPlacesPanel({ settings, onChange }: PanelProps): ReactElement {
  const text = usePageT().account.alerts;
  const favorites = useSavedPlaces('favorites');
  const recents = useSavedPlaces('recents');
  const [cities, setCities] = useState<City[]>(() => {
    const saved = [...favorites, ...recents];
    // The saved copy also has the region and the country.
    const current = settings.places.map(place => saved.find(({ id }) => id === place.id) ?? place);
    const hidden = hiddenAlertCities();
    return uniqueCities([...current, ...saved.filter(({ id }) => !hidden.includes(id))]);
  });
  const [openId, setOpenId] = useState<number | null>(null);
  const hasMouse = useMediaQuery('(hover: hover)');
  const [removed, setRemoved] = useState<readonly number[]>([]);
  const chosen = new Set(settings.places.map(place => place.id));
  const isFull = settings.places.length >= MAX_ALERT_PLACES;

  const choose = ({ id, name, latitude, longitude }: City, isOn: boolean) => {
    onChange(({ places }) => {
      const others = places.filter(place => place.id !== id);
      return { places: isOn ? [...others, { id, name, latitude, longitude }] : others };
    });
  };

  // Also one that comes back because its deletion wasn't saved: it still gets warnings.
  const shown: City[] = [
    ...cities.filter(({ id }) => chosen.has(id) || !removed.includes(id)),
    ...settings.places.filter(place => !cities.some(({ id }) => id === place.id))
  ];

  /** Also one that another device has added since this window was opened. */
  const list = (city: City) =>
    setCities(current => (current.some(({ id }) => id === city.id) ? current : [...current, city]));

  const remove = (city: City) => {
    list(city);
    const hidden = [...hiddenAlertCities(), city.id];
    // Only those that would be offered again, so that the list of ids doesn't grow for ever.
    saveHiddenAlertCities(
      [...new Set([...favorites, ...recents].map(({ id }) => id))].filter(id => hidden.includes(id))
    );
    if (chosen.has(city.id)) choose(city, false);
  };
  /** Whoever picks a city or turns its switch wants it in the list. */
  const keep = (city: City) => {
    list(city);
    setRemoved(current => current.filter(id => id !== city.id));
    saveHiddenAlertCities(hiddenAlertCities().filter(id => id !== city.id));
  };

  const rows = shown.length > 0 && (
    // Up to the edges of the window, where the rows slide away.
    <ul className="-mx-6 divide-y divide-border">
      {shown.map(city => (
        <SwipeRow
          key={city.id}
          deleteText={text.remove}
          deleteLabel={text.removeCity(city.name)}
          isOpen={openId === city.id}
          onOpenChange={isOpen =>
            setOpenId(current => (isOpen ? city.id : current === city.id ? null : current))
          }
          onDelete={() => remove(city)}
          onGone={() => setRemoved(current => [...current, city.id])}>
          <SwitchLine
            icon="location"
            title={city.name}
            hint={formatPlaceSubtitle(city)}
            checked={chosen.has(city.id)}
            disabled={isFull && !chosen.has(city.id)}
            onChange={isOn => {
              keep(city);
              choose(city, isOn);
            }}
          />
        </SwipeRow>
      ))}
    </ul>
  );

  return (
    <div className="grid gap-4">
      <p className="text-sm text-text-secondary">
        {text.placesHint(MAX_ALERT_PLACES)}
        {!hasMouse && shown.length > 0 && ` ${text.swipeHint}`}
      </p>
      {/* The field stays above the list, so neither the results nor the keyboard move it. */}
      <CitySearch
        isFull={isFull}
        onPick={city => {
          keep(city);
          choose(city, true);
        }}>
        {rows}
      </CitySearch>
    </div>
  );
}

export function AlertQuietPanel({ settings, onChange }: PanelProps): ReactElement {
  const text = usePageT().account.alerts;
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-4">
        {/* Not controlled: a half-typed time is empty and must not jump back. */}
        <TextField
          type="time"
          label={text.quietFrom}
          defaultValue={settings.quietFrom}
          onChange={event => {
            const quietFrom = event.target.value;
            if (quietFrom) onChange(() => ({ quietFrom }));
          }}
        />
        <TextField
          type="time"
          label={text.quietTo}
          defaultValue={settings.quietTo}
          onChange={event => {
            const quietTo = event.target.value;
            if (quietTo) onChange(() => ({ quietTo }));
          }}
        />
      </div>
      <p className="text-sm text-text-secondary">{text.quietHint}</p>
    </div>
  );
}
