import { compareWithUsual, usualPeriods, usualTemperature } from './usual';

describe('usual temperature', () => {
  it('takes two weeks around the date in each year, across New Year too', () => {
    const periods = usualPeriods('2026-12-28');
    expect(periods).toHaveLength(30);
    expect(periods[0]).toEqual({ start: '1991-12-21', end: '1992-01-04' });
    expect(periods.at(-1)).toEqual({ start: '2020-12-21', end: '2021-01-04' });
    expect(usualPeriods('2028-02-29')[0]).toEqual({ start: '1991-02-22', end: '1991-03-08' });
  });

  it('finds the average and the range of half of the days', () => {
    const values = Array.from({ length: 401 }, (_, index) => index / 10 - 20);
    const usual = usualTemperature([null, ...values.reverse()]);
    expect(usual?.mean).toBeCloseTo(0);
    expect(usual?.low).toBeCloseTo(-10);
    expect(usual?.high).toBeCloseTo(10);
  });

  it('says nothing from too few days', () => {
    expect(usualTemperature(Array.from({ length: 299 }, () => 1))).toBeNull();
    expect(usualTemperature(Array.from({ length: 450 }, () => null))).toBeNull();
  });
});

describe('comparison with the usual temperature', () => {
  const usual = { mean: -0.9, low: -3.9, high: 2.5 };
  const difference = (today: number | null, unit: 'celsius' | 'fahrenheit' = 'celsius') =>
    compareWithUsual(today, usual, unit)?.difference;

  it('counts the difference between the numbers people see', () => {
    // 4° today and usually -1°.
    expect(difference(3.6)).toBe(5);
    expect(difference(-7)).toBe(-6);
  });

  it('stays silent about a small difference, in either unit', () => {
    expect(difference(2)).toBeUndefined();
    expect(difference(2.2)).toBe(3);
    expect(difference(4.4, 'fahrenheit')).toBeUndefined();
    expect(difference(4.6, 'fahrenheit')).toBe(6);
  });

  it('needs both temperatures', () => {
    expect(difference(null)).toBeUndefined();
    expect(compareWithUsual(5, null, 'celsius')).toBeNull();
    expect(compareWithUsual(5, undefined, 'celsius')).toBeNull();
  });
});
