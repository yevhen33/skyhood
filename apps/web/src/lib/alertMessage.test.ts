import { composeNotification, type AlertReader } from './alertMessage';
import type { WeatherAlert } from './weatherAlerts';

// 15:00 UTC, 17:00 in the city.
const place = { id: 702550, name: 'Львів', utcOffset: 7200 };
const startsAt = Date.UTC(2026, 6, 1, 15) / 1000;
const storm: WeatherAlert = { kind: 'storm', startsAt, value: null, isFirst: false };
const wind: WeatherAlert = { kind: 'wind', startsAt, value: 19.4, isFirst: false };
const frost: WeatherAlert = { kind: 'frost', startsAt, value: -0.3, isFirst: true };
const metric = (language: AlertReader['language']): AlertReader => ({
  language,
  temperatureUnit: 'celsius',
  windUnit: 'ms'
});

it('names the city, the danger and the local time', () => {
  expect(composeNotification(place, [storm, wind], metric('ru'))).toEqual({
    title: 'Львів: гроза около 17:00',
    body: 'Порывы ветра до 19 м/с. По прогнозу, это не официальное предупреждение.',
    url: '/ru/search/702550',
    tag: 'weather-702550'
  });
});

it('speaks every language', () => {
  expect(composeNotification(place, [storm], metric('uk')).title).toBe(
    'Львів: гроза близько 17:00'
  );
  expect(composeNotification(place, [storm], metric('en')).title).toMatch(
    /^Львів: thunderstorm around 5:00\sPM$/
  );
});

it('says when the danger is already here', () => {
  const now = { ...storm, startsAt: null };
  expect(composeNotification(place, [now], metric('ru')).title).toBe('Львів: гроза сейчас');
});

it('never calls 0° a frost', () => {
  expect(composeNotification(place, [frost], metric('ru')).title).toBe(
    'Львів: первый мороз, до −1°C'
  );
});

it('uses the units of the reader', () => {
  const reader: AlertReader = { language: 'en', temperatureUnit: 'fahrenheit', windUnit: 'mph' };
  const heat: WeatherAlert = { kind: 'heat', startsAt, value: 35, isFirst: false };
  const { title, body } = composeNotification(place, [wind, heat], reader);
  expect(title).toBe('Львів: wind gusts up to 43 mph');
  expect(body).toContain('Heat up to 95°F.');
});
