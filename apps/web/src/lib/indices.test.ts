import {
  airAdvice,
  aqiLevel,
  describePressureTrend,
  formatDuration,
  pollenLevel,
  uvLevel
} from './indices';
import { formatPressure, formatVisibility } from './units';
import { METRIC_UNITS } from '../api/openMeteo';

describe('uvLevel', () => {
  it.each([
    [0, 'Low'],
    [2.4, 'Low'],
    [2.5, 'Moderate'],
    [5, 'Moderate'],
    [6, 'High'],
    [10.4, 'Very high'],
    [11, 'Extreme']
  ])('%s → %s', (value, label) => {
    expect(uvLevel(value).label).toBe(label);
  });
});

describe('aqiLevel', () => {
  it('uses the European bands', () => {
    expect(aqiLevel(19, 'european')).toEqual({ label: 'Good', severity: 'good' });
    expect(aqiLevel(20, 'european').label).toBe('Fair');
    expect(aqiLevel(69, 'european')).toEqual({ label: 'Poor', severity: 'poor' });
    expect(aqiLevel(130, 'european').label).toBe('Extremely poor');
  });

  it('uses the US EPA categories', () => {
    expect(aqiLevel(50, 'us').label).toBe('Good');
    expect(aqiLevel(89, 'us')).toEqual({ label: 'Moderate', severity: 'moderate' });
    expect(aqiLevel(120, 'us').label).toBe('Unhealthy for sensitive groups');
    expect(aqiLevel(400, 'us').label).toBe('Hazardous');
  });
});

describe('pollenLevel', () => {
  it('uses per-type thresholds', () => {
    expect(pollenLevel('birch', 9).label).toBe('Low');
    expect(pollenLevel('birch', 40).label).toBe('Moderate');
    expect(pollenLevel('grass', 40).label).toBe('Moderate');
    expect(pollenLevel('grass', 60)).toEqual({ label: 'High', severity: 'poor' });
  });
});

describe('describePressureTrend', () => {
  it.each([
    [null, null],
    [0.6, 'steady'],
    [-0.9, 'steady'],
    [1.5, 'rising'],
    [-2.4, 'falling']
  ])('%s → %s', (trend, expected) => {
    expect(describePressureTrend(trend)).toBe(expected);
  });
});

describe('formatting', () => {
  it('formats durations', () => {
    expect(formatDuration(8 * 3600 + 180)).toBe('8 h 3 min');
    expect(formatDuration(16 * 3600)).toBe('16 h');
    expect(formatDuration(null)).toBe('—');
  });

  it('formats visibility in metric and imperial', () => {
    expect(formatVisibility(12400, METRIC_UNITS)).toBe('12.4 km');
    expect(formatVisibility(350, METRIC_UNITS)).toBe('350 m');
    expect(formatVisibility(16093, { ...METRIC_UNITS, windSpeed: 'mph' })).toBe('10 mi');
    expect(formatVisibility(null, METRIC_UNITS)).toBe('—');
  });

  it('formats pressure', () => {
    expect(formatPressure(1018.6, METRIC_UNITS)).toBe('1019 hPa');
    expect(formatPressure(1013.25, { ...METRIC_UNITS, pressure: 'mmhg' })).toBe('760 mmHg');
    expect(formatPressure(1013.25, { ...METRIC_UNITS, pressure: 'inhg' })).toBe('29.92 inHg');
    expect(formatPressure(null, METRIC_UNITS)).toBe('—');
  });
});

describe('airAdvice', () => {
  it.each([
    [39, 'european', 'fine'],
    [40, 'european', 'sensitive'],
    [60, 'european', 'less'],
    [80, 'european', 'stayIn'],
    [50, 'us', 'fine'],
    [51, 'us', 'sensitive'],
    [150, 'us', 'sensitive'],
    [151, 'us', 'less'],
    [201, 'us', 'stayIn']
  ] as const)('for %d on the %s scale says %s', (value, scale, expected) => {
    expect(airAdvice(value, scale)).toBe(expected);
  });
});
