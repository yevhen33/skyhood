import type { AirQuality, HourlyForecast } from '../api/types';
import { METRIC_UNITS } from '../api/openMeteo';
import { ru } from '../i18n/messages/ru';
import { bestTimeOutside, describeBestTime } from './outside';

type HourChanges = Partial<Omit<HourlyForecast, 'time'>>;

const TODAY = '2026-06-15';
const TOMORROW = '2026-06-16';
const at = (date: string, hour: number) => `${date}T${String(hour).padStart(2, '0')}:00`;

/** Two pleasant days with the same weather every hour, except for the given hours of today. */
function hourly(changes: Record<number, HourChanges> = {}, all: HourChanges = {}) {
  return [TODAY, TOMORROW].flatMap(date =>
    Array.from({ length: 24 }, (_, hour): HourlyForecast => ({
      time: at(date, hour),
      temperature: 18,
      feelsLike: 18,
      precipitationProbability: 0,
      precipitation: 0,
      weatherCode: 1,
      windSpeed: 2,
      isDay: hour >= 5 && hour < 21,
      pressure: 1015,
      uvIndex: 3,
      windGusts: 5,
      ...all,
      ...(date === TODAY ? changes[hour] : undefined)
    }))
  );
}

/** Air with the same European index every hour, except for the given hours of today. */
function airOf(index: number, changes: Record<number, number> = {}): AirQuality {
  return {
    time: at(TODAY, 9),
    europeanAqi: index,
    usAqi: index,
    pm25: null,
    pm10: null,
    ozone: null,
    nitrogenDioxide: null,
    pollen: {},
    hourly: Array.from({ length: 24 }, (_, hour) => {
      const value = changes[hour] ?? index;
      return { time: at(TODAY, hour), europeanAqi: value, usAqi: value };
    })
  };
}

interface Options {
  hour?: number;
  code?: number;
  air?: AirQuality;
  units?: typeof METRIC_UNITS;
  scale?: 'european' | 'us';
}

function best(hours: HourlyForecast[], options: Options = {}): string | null {
  const { hour = 9, code = 1, air, units = METRIC_UNITS, scale = 'european' } = options;
  const result = bestTimeOutside({
    current: { weatherCode: code },
    hourly: hours,
    air,
    scale,
    units,
    localNow: `${TODAY}T${String(hour).padStart(2, '0')}:20`
  });
  return result && describeBestTime(result);
}

/** Every hour but 14:00 to 17:00. */
const except14to17 = (changes: HourChanges) =>
  Object.fromEntries(
    Array.from({ length: 24 }, (_, hour): [number, HourChanges] => [hour, changes]).filter(
      ([hour]) => hour < 14 || hour >= 17
    )
  );

describe('bestTimeOutside', () => {
  it('prefers the earliest of equal hours, three at most', () => {
    expect(best(hourly())).toBe('Best time to go out: now, until 12:00');
    expect(best(hourly(), { hour: 5 })).toBe('Best time to go out: 07:00–10:00');
  });

  it.each<[string, HourChanges]>([
    ['warmer', { feelsLike: 13.9 }],
    ['cooler', { feelsLike: 21.1 }],
    ['drier', { precipitationProbability: 10 }],
    ['calmer', { windSpeed: 4.1 }],
    ['lighter', { isDay: false }],
    ['with less sun', { uvIndex: 6 }]
  ])('prefers %s hours', (_, changes) => {
    expect(best(hourly(except14to17(changes)))).toBe('Best time to go out: 14:00–17:00');
  });

  it.each<[string, HourChanges, HourChanges]>([
    ['rain', { precipitationProbability: 50 }, { precipitationProbability: 49 }],
    ['cold', { feelsLike: -15.1 }, { feelsLike: -15 }],
    ['heat', { feelsLike: 32.1 }, { feelsLike: 32 }],
    ['wind', { windSpeed: 10 }, { windSpeed: 9.9 }],
    ['sun', { uvIndex: 8 }, { uvIndex: 7.9 }]
  ])('never recommends %s beyond its limit', (_, over, within) => {
    expect(best(hourly({}, over))).toBe('No good time for a walk today');
    expect(best(hourly({}, within))).toBe('Best time to go out: now, until 12:00');
  });

  it('takes the air into account, on the scale on screen', () => {
    const poorMorning = { 9: 60, 10: 60, 11: 60 };
    expect(best(hourly(), { air: airOf(59, poorMorning) })).toBe(
      'Best time to go out: 12:00–15:00'
    );
    expect(best(hourly(), { air: airOf(39, { 9: 40, 10: 40, 11: 40 }) })).toBe(
      'Best time to go out: 12:00–15:00'
    );
    expect(best(hourly(), { air: airOf(60) })).toBe('No good time for a walk today');
    // The same number is only moderate on the US scale.
    expect(best(hourly(), { air: airOf(60), scale: 'us' })).toBe(
      'Best time to go out: now, until 12:00'
    );
  });

  it('is shorter when the good hours are few', () => {
    const wet = { precipitationProbability: 80 };
    const oneGoodHour = hourly({ ...except14to17(wet), 15: wet, 16: wet });
    expect(best(oneGoodHour)).toBe('Best time to go out: 14:00–15:00');
  });

  it('does not start now while it is raining', () => {
    expect(best(hourly(), { code: 61 })).toBe('Best time to go out: 10:00–13:00');
  });

  it('looks at tomorrow when less than two hours are left', () => {
    expect(best(hourly(), { hour: 20 })).toBe('Best time to go out: now, until 22:00');
    expect(best(hourly(), { hour: 21 })).toBe('Best time tomorrow: 07:00–10:00');
    expect(best(hourly({}, { feelsLike: 40 }), { hour: 23 })).toBe(
      'No good time for a walk tomorrow'
    );
  });

  it('says nothing without data, and skips single hours without it', () => {
    expect(best(hourly({}, { feelsLike: null, temperature: null }))).toBeNull();
    expect(best(hourly({}, { precipitationProbability: null }))).toBeNull();
    expect(best([])).toBeNull();
    expect(best(hourly({ 9: { precipitationProbability: null } }))).toBe(
      'Best time to go out: 10:00–13:00'
    );
  });

  it('converts Fahrenheit and miles per hour', () => {
    const units = {
      temperature: 'fahrenheit',
      windSpeed: 'mph',
      precipitation: 'inch',
      pressure: 'inhg'
    } as const;
    expect(best(hourly({}, { feelsLike: 64, windSpeed: 22 }), { units })).toBe(
      'Best time to go out: now, until 12:00'
    );
    expect(best(hourly({}, { feelsLike: 64, windSpeed: 23 }), { units })).toBe(
      'No good time for a walk today'
    );
  });

  it('is translated', () => {
    expect(describeBestTime({ type: 'none', day: 'tomorrow' }, ru)).toBe(
      'Завтра не лучший день для прогулки'
    );
  });
});
