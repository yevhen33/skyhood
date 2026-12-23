// Texts of the push warnings, sent by api/push-check.ts. Apart from the other messages, so that the
// function doesn't load the whole app's and the app doesn't load these.
import type { Language } from '../languages.js';

interface AlertMessages {
  now: string;
  around: (time: string) => string;
  /** `when` is one of the two above. */
  storm: (when: string) => string;
  rain: (when: string) => string;
  wind: (speed: string) => string;
  heat: (temperature: string) => string;
  frost: (temperature: string) => string;
  firstFrost: (temperature: string) => string;
  windUnits: Record<'ms' | 'kmh' | 'mph', string>;
  note: string;
}

export const ALERT_MESSAGES: Record<Language, AlertMessages> = {
  en: {
    now: 'now',
    around: time => `around ${time}`,
    storm: when => `thunderstorm ${when}`,
    rain: when => `rain ${when}`,
    wind: speed => `wind gusts up to ${speed}`,
    heat: temperature => `heat up to ${temperature}`,
    frost: temperature => `hard frost, down to ${temperature}`,
    firstFrost: temperature => `first frost, down to ${temperature}`,
    windUnits: { ms: 'm/s', kmh: 'km/h', mph: 'mph' },
    note: 'From the forecast, not an official warning.'
  },
  uk: {
    now: 'зараз',
    around: time => `близько ${time}`,
    storm: when => `гроза ${when}`,
    rain: when => `дощ ${when}`,
    wind: speed => `пориви вітру до ${speed}`,
    heat: temperature => `спека до ${temperature}`,
    frost: temperature => `сильний мороз, до ${temperature}`,
    firstFrost: temperature => `перший мороз, до ${temperature}`,
    windUnits: { ms: 'м/с', kmh: 'км/год', mph: 'миль/год' },
    note: 'За прогнозом, це не офіційне попередження.'
  },
  ru: {
    now: 'сейчас',
    around: time => `около ${time}`,
    storm: when => `гроза ${when}`,
    rain: when => `дождь ${when}`,
    wind: speed => `порывы ветра до ${speed}`,
    heat: temperature => `жара до ${temperature}`,
    frost: temperature => `сильный мороз, до ${temperature}`,
    firstFrost: temperature => `первый мороз, до ${temperature}`,
    windUnits: { ms: 'м/с', kmh: 'км/ч', mph: 'миль/ч' },
    note: 'По прогнозу, это не официальное предупреждение.'
  }
};
