import type { DailyForecast, HourlyForecast } from '../api/types';
import { ru } from '../i18n/messages/ru';
import { uk } from '../i18n/messages/uk';
import { summarizeDays } from './daySummary';

const TODAY = '2026-12-28';

function makeDay(index: number, values: Partial<DailyForecast> = {}): DailyForecast {
  return {
    date: new Date(Date.UTC(2026, 11, 28 + index)).toISOString().slice(0, 10),
    weatherCode: 3,
    tempMax: index === 0 ? 9 : index === 3 ? 6 : 2,
    tempMin: -1,
    precipitationProbability: index === 0 || index === 2 ? 90 : 10,
    sunrise: '',
    sunset: '',
    daylightDuration: null,
    ...values
  } as DailyForecast;
}

const days = Array.from({ length: 8 }, (_, index) => makeDay(index));
const makeHours = (chance: number | null) =>
  Array.from({ length: 24 }, (_, hour) => ({
    time: `2026-12-29T${String(hour).padStart(2, '0')}:00`,
    weatherCode: 3,
    precipitationProbability: chance
  })) as HourlyForecast[];

const summarize = (
  values: DailyForecast[],
  { cityName, t, chance = 10 }: { cityName?: string; t?: typeof uk; chance?: number | null } = {}
) => summarizeDays({ days: values, hourly: makeHours(chance), today: TODAY, cityName }, t);

describe('summarizeDays', () => {
  it('tells about tomorrow and the week after today in every language', () => {
    // Today was the warmest and wet, but it's partly over.
    expect(summarize(days, { cityName: 'Lviv' })).toBe(
      'Lviv tomorrow: overcast, no precipitation, -1° to 2°. Next 7 days: warmest on December 31, up to 6°, rain or snow likely on 1 day.'
    );
    expect(summarize(days, { cityName: 'Львів', t: uk })).toBe(
      'Львів, завтра: хмарно, без опадів, від -1° до 2°. Найближчі 7 днів: найтепліше 31 грудня, до 6°, днів з імовірними опадами: 1.'
    );
    expect(summarize(days, { cityName: 'Львов', t: ru })).toBe(
      'Львов, завтра: пасмурно, без осадков, от -1° до 2°. Ближайшие 7 дней: теплее всего 31 декабря, до 6°, дней с вероятными осадками: 1.'
    );
  });

  it('promises dry weather only when no chance of rain is shown', () => {
    const withChance = (precipitationProbability: number | null) =>
      days.map(day => ({ ...day, precipitationProbability }));
    expect(summarize(withChance(10))).toMatch(/no precipitation.*no rain or snow expected\.$/);
    for (const chance of [45, null]) {
      expect(summarize(withChance(chance), { chance })).toBe(
        'Tomorrow: overcast, -1° to 2°. Next 7 days: warmest on December 31, up to 6°.'
      );
    }
  });

  it('does not contradict a light rain with a low chance', () => {
    const lightRain = days.map((day, index) => ({
      ...day,
      weatherCode: index === 1 ? 61 : 3,
      precipitationProbability: 15
    }));
    const text = summarize(lightRain);
    expect(text).toContain('Tomorrow: slight rain');
    expect(text).not.toContain('no rain');
  });

  it('leaves out what is unknown', () => {
    expect(summarize([makeDay(0), makeDay(1, { tempMax: null })])).toBe('');
  });
});
