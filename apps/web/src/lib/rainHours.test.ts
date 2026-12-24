import { toForecast } from '../api/openMeteo';
import type { HourlyForecast } from '../api/types';
import { en } from '../i18n/messages/en';
import { makeForecastResponse } from '../test/fixtures';
import { localRainHour, rainHourLabel, wettestHour } from './rainHours';

const base = toForecast(makeForecastResponse(7)).hourly[0] as HourlyForecast;
const hourly = (amounts: (number | null)[]): HourlyForecast[] =>
  amounts.map((precipitation, index) => ({
    ...base,
    time: `2026-12-24T${String(index).padStart(2, '0')}:00`,
    precipitation
  }));
const hours = ['2026-12-24T01:00', '2026-12-24T02:00', '2026-12-24T03:00'];

it('shows a UTC hour in the time of the place', () => {
  expect(localRainHour('2026-12-24T23', 'Europe/Kyiv')).toBe('2026-12-25T01:00');
  expect(localRainHour('2026-12-24T14', 'Asia/Kolkata')).toBe('2026-12-24T19:30');
  expect(localRainHour('2026-12-24T14', 'Nowhere/Land')).toBe('2026-12-24T14:00');
});

it('names the day only when it is not today', () => {
  expect(rainHourLabel('2026-12-24T18:00', '2026-12-24', en)).toBe('18:00');
  expect(rainHourLabel('2026-12-25T08:00', '2026-12-24', en)).toBe('Fri, 25, 08:00');
});

it('starts from the wettest of the hours on the map', () => {
  // The most rain falls at 00:00, before the map begins.
  expect(wettestHour(hours, hourly([9, 0.1, 2, 0.5]))).toBe(1);
  // Inches: drizzle is far below 0.1.
  expect(wettestHour(hours, hourly([0, 0, 0, 0.004]))).toBe(2);
});

it('starts from now when it stays dry or nothing is known', () => {
  expect(wettestHour(hours, hourly([5, 0, 0, 0]))).toBe(0);
  expect(wettestHour(hours, hourly([5, null, null, null]))).toBe(0);
  expect(wettestHour(hours, [])).toBe(0);
});
