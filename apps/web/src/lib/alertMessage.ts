// Turns the warnings of one city into one notification. Used by api/push-check.ts, and its result is
// what the service worker shows.
import { sharedCityPath } from '../config/sharedLinks.js';
import type { Language } from '../i18n/languages.js';
import { ALERT_MESSAGES } from '../i18n/messages/alerts.js';
import type { WeatherAlert } from './weatherAlerts.js';

export interface AlertReader {
  language: Language;
  temperatureUnit: 'celsius' | 'fahrenheit';
  windUnit: 'ms' | 'kmh' | 'mph';
}

export interface AlertPlace {
  id: number;
  name: string;
  /** Seconds to add to UTC for the time in the city. */
  utcOffset: number;
}

export interface AlertNotification {
  title: string;
  /** The other warnings, empty without any. That none is official is said in the settings and terms. */
  body: string;
  url: string;
  /** A newer warning about the city replaces the older one on the screen. */
  tag: string;
}

const PER_METRE_PER_SECOND = { ms: 1, kmh: 3.6, mph: 2.23694 };

function describe(alert: WeatherAlert, reader: AlertReader, utcOffset: number): string {
  const text = ALERT_MESSAGES[reader.language];
  const value = alert.value ?? 0;

  const when = () => {
    if (alert.startsAt === null) return text.now;
    const local = new Date((alert.startsAt + utcOffset) * 1000);
    return text.around(
      local.toLocaleTimeString(reader.language, { timeStyle: 'short', timeZone: 'UTC' })
    );
  };
  // Frost is rounded down: "0°" would be no frost.
  const temperature = (round: (degrees: number) => number) => {
    const isFahrenheit = reader.temperatureUnit === 'fahrenheit';
    const degrees = round(isFahrenheit ? (value * 9) / 5 + 32 : value);
    return `${String(degrees).replace('-', '−')}°${isFahrenheit ? 'F' : 'C'}`;
  };

  switch (alert.kind) {
    case 'storm':
      return text.storm(when());
    case 'rain':
      return text.rain(when());
    case 'wind': {
      const speed = Math.round(value * PER_METRE_PER_SECOND[reader.windUnit]);
      return text.wind(`${speed} ${text.windUnits[reader.windUnit]}`);
    }
    case 'heat':
      return text.heat(temperature(Math.round));
    case 'frost':
      return (alert.isFirst ? text.firstFrost : text.frost)(temperature(Math.floor));
  }
}

const sentence = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;

/** The first warning is the title, so the order of `alerts` matters. */
export function composeNotification(
  place: AlertPlace,
  alerts: readonly [WeatherAlert, ...WeatherAlert[]],
  reader: AlertReader
): AlertNotification {
  const [main, ...others] = alerts;
  return {
    title: `${place.name}: ${describe(main, reader, place.utcOffset)}`,
    body: others.map(alert => sentence(describe(alert, reader, place.utcOffset))).join(' '),
    url: sharedCityPath(place.id, reader.language),
    tag: `weather-${place.id}`
  };
}
