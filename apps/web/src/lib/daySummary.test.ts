import type { DailyForecast } from '../api/types';
import { ru } from '../i18n/messages/ru';
import { uk } from '../i18n/messages/uk';
import { summarizeDays } from './daySummary';

const TODAY = '2026-12-28';

function makeDay(index: number, values: Partial<DailyForecast> = {}): DailyForecast {
  return {
    date: new Date(Date.UTC(2026, 11, 28 + index)).toISOString().slice(0, 10),
    weatherCode: 3,
    tempMax: index === 3 ? 6 : 2,
    tempMin: -1,
    precipitationProbability: index < 2 ? 70 : 10,
    sunrise: '',
    sunset: '',
    daylightDuration: null,
    ...values
  } as DailyForecast;
}

const week = Array.from({ length: 7 }, (_, index) => makeDay(index));
const summarize = (days: DailyForecast[], cityName?: string, t?: typeof uk) =>
  summarizeDays({ days, hourly: [], today: TODAY, cityName }, t);

describe('summarizeDays', () => {
  it('tells about tomorrow and the week in every language', () => {
    expect(summarize(week, 'Lviv')).toBe(
      'Lviv tomorrow: overcast, no precipitation, -1° to 2°. Next 7 days: warmest on December 31, up to 6°, rain or snow likely on 2 days.'
    );
    expect(summarize(week, 'Львів', uk)).toBe(
      'Львів, завтра: хмарно, без опадів, від -1° до 2°. Найближчі 7 днів: найтепліше 31 грудня, до 6°, днів з імовірними опадами: 2.'
    );
    expect(summarize(week, 'Львов', ru)).toBe(
      'Львов, завтра: пасмурно, без осадков, от -1° до 2°. Ближайшие 7 дней: теплее всего 31 декабря, до 6°, дней с вероятными осадками: 2.'
    );
  });

  it('leaves out what is unknown', () => {
    expect(summarize(week.map(day => ({ ...day, precipitationProbability: null })))).toBe(
      'Tomorrow: overcast, no precipitation, -1° to 2°. Next 7 days: warmest on December 31, up to 6°.'
    );
    expect(summarize([makeDay(0), makeDay(1, { tempMax: null })])).toBe('');
  });
});
