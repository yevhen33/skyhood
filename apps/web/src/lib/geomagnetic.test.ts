import { currentKp, dailyMaxKp, kpLevel } from './geomagnetic';
import type { KpPeriod } from './spaceWeatherSchema';

const period = (time: string, kp: number): KpPeriod => ({ time, kp, kind: 'predicted' });

describe('kpLevel', () => {
  it.each([
    [0, { type: 'quiet', severity: 'good' }],
    [3.33, { type: 'quiet', severity: 'good' }],
    [3.67, { type: 'active', severity: 'moderate' }],
    [4.67, { type: 'storm', scale: 1, severity: 'moderate' }],
    [6, { type: 'storm', scale: 2, severity: 'moderate' }],
    [7, { type: 'storm', scale: 3, severity: 'poor' }],
    [9, { type: 'storm', scale: 5, severity: 'poor' }]
  ])('Kp %s', (kp, level) => {
    expect(kpLevel(kp)).toEqual(level);
  });
});

describe('currentKp', () => {
  const periods = [period('2026-12-21T15:00:00Z', 2), period('2026-12-21T18:00:00Z', 3)];

  it('takes the 3-hour period that contains now', () => {
    expect(currentKp(periods, new Date('2026-12-21T18:00:00Z'))?.kp).toBe(3);
    expect(currentKp(periods, new Date('2026-12-21T17:59:59Z'))?.kp).toBe(2);
  });

  it('is null when the data does not reach now', () => {
    expect(currentKp(periods, new Date('2026-12-21T21:00:00Z'))).toBeNull();
  });
});

describe('dailyMaxKp', () => {
  const periods = [
    period('2026-12-21T18:00:00Z', 2),
    period('2026-12-21T21:00:00Z', 4.67),
    period('2026-12-22T12:00:00Z', 3),
    period('2026-12-23T21:00:00Z', 5.33)
  ];

  it('groups the periods by the local days of the place', () => {
    expect(dailyMaxKp(periods, 'UTC', '2026-12-21')).toEqual([
      { date: '2026-12-21', maxKp: 4.67 },
      { date: '2026-12-22', maxKp: 3 },
      { date: '2026-12-23', maxKp: 5.33 }
    ]);
    // In Tokyo (UTC+9) 18:00 and 21:00 UTC are already the next morning.
    expect(dailyMaxKp(periods, 'Asia/Tokyo', '2026-12-21')).toEqual([
      { date: '2026-12-22', maxKp: 4.67 }
    ]);
  });

  it('leaves out days without data and an unknown time zone', () => {
    expect(dailyMaxKp(periods, 'UTC', '2026-12-25')).toEqual([]);
    expect(dailyMaxKp(periods, 'Mars/Olympus', '2026-12-21')).toEqual([]);
  });
});
