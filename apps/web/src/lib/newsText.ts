// The words of a news event. Used by the News page and by the Vercel function api/city-preview.ts.
import type { Messages } from '../i18n/messages/en.js';
import type { PageMessages } from '../i18n/messages/en.pages.js';
import { formatCountries } from './countries.js';
import { formatNumber } from './format.js';
import type { NewsEvent } from './newsSchema.js';
import { oceanAt } from './oceans.js';
import type { Units } from './unitDefaults.js';
import { formatWindSpeed, toMetresPerSecond } from './units.js';

type NewsMessages = PageMessages['news'];

const ACRES_PER_HECTARE = 2.471;

/** Hectares, or acres for those who use miles; rounded like a distance. */
function formatArea(hectares: number, units: Units, t: Messages, text: NewsMessages) {
  const isImperial = units.windSpeed === 'mph';
  const value = isImperial ? hectares * ACRES_PER_HECTARE : hectares;
  const rounded = Math.max(1, Number(value.toPrecision(2)));
  // Grouped, unlike other numbers here: 120 000 reads better than 120000.
  return `${rounded.toLocaleString(t.locale)}\u00a0${isImperial ? text.acres : text.hectares}`;
}

/** Texts built from the data, so they are in the user's language; only place names are English. */
export function eventTitle(
  event: NewsEvent,
  units: Units,
  t: Messages,
  text: NewsMessages
): string {
  switch (event.type) {
    case 'earthquake':
      return text.titles.earthquake(formatNumber(event.magnitude, 1, t));
    case 'storm':
      return text.titles.storm(event.name);
    case 'flood':
      return text.titles.flood;
    case 'wildfire':
      return text.titles.wildfire(formatArea(event.area, units, t, text));
    case 'volcano':
      return text.titles.volcano(event.name);
  }
}

export interface EventPlace {
  text: string;
  /** The strongest wind of a storm. */
  wind?: string;
  /** A name as the source gives it. */
  isEnglish?: boolean;
}

export function eventPlace(
  event: NewsEvent,
  units: Units,
  t: Messages,
  text: NewsMessages
): EventPlace | null {
  if (event.type === 'storm') {
    const wind = Math.round(event.maxWind / toMetresPerSecond(1, units.windSpeed));
    return {
      text: text.oceans[oceanAt(event.latitude, event.longitude)],
      wind: text.maxWind(formatWindSpeed(wind, units, t))
    };
  }
  if (event.type === 'flood' || event.type === 'wildfire')
    return { text: formatCountries(event.countries, t.locale, text.andMore) };
  return event.place ? { text: event.place, isEnglish: true } : null;
}

/** `timeZone`: the reader's own by default. */
export function eventDate(
  event: NewsEvent,
  t: Messages,
  text: NewsMessages,
  timeZone?: string
): string {
  const lasts = event.type === 'flood' || event.type === 'wildfire';
  // A start is known to the day, so a time zone must not move it.
  const options: Intl.DateTimeFormatOptions =
    event.type === 'volcano' || lasts
      ? { timeZone: 'UTC' }
      : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone };
  const date = new Date(event.time).toLocaleString(t.locale, {
    day: 'numeric',
    month: 'long',
    ...options
  });
  return lasts ? text.since(date) : date;
}

/** The day an own post or a headline came out. */
export const newsDay = (time: string, t: Messages): string =>
  new Intl.DateTimeFormat(t.locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(time)
  );
