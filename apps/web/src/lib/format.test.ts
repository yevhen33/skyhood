import {
  formatDayLabel,
  formatNumber,
  formatPercent,
  formatPlaceSubtitle,
  formatLongDate,
  formatTemperature,
  describeTemperature,
  localDateTimeInTimeZone,
  formatTime,
  formatTimeAgo,
  windDirectionLabel
} from './format';

describe('formatDayLabel', () => {
  it('labels the current date of the place as Today, wherever it is in the list', () => {
    expect(formatDayLabel('2026-12-15', '2026-12-15')).toBe('Today');
    expect(formatDayLabel('2026-12-16', '2026-12-16')).toBe('Today');
  });

  it('uses the weekday and the day otherwise, independent of the viewer time zone', () => {
    // 2026-12-17 is a Thursday.
    expect(formatDayLabel('2026-12-17', '2026-12-15')).toBe('Thu, 17');
    expect(formatDayLabel('2027-01-01', '2026-12-31')).toBe('Fri, 1');
  });
});

describe('formatLongDate', () => {
  it('formats a plain ISO date', () => {
    expect(formatLongDate('2026-12-15')).toBe('Tuesday, December 15');
  });
});

describe('formatTime', () => {
  it('extracts HH:MM from a local ISO date-time', () => {
    expect(formatTime('2026-12-15T07:51')).toBe('07:51');
  });

  it('returns a dash for empty values', () => {
    expect(formatTime('')).toBe('—');
  });
});

describe('formatTemperature', () => {
  it.each([
    [21.6, '22°'],
    [-2.4, '-2°'],
    [-0.4, '0°'],
    [0, '0°']
  ])('formats %s as %s', (input, expected) => {
    expect(formatTemperature(input)).toBe(expected);
  });
});

describe('formatPercent / formatNumber', () => {
  it('renders missing values as a dash', () => {
    expect(formatTemperature(null)).toBe('—');
    expect(formatNumber(null)).toBe('—');
    expect(windDirectionLabel(null)).toBe('');
  });

  it('handles missing percentages', () => {
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(44.6)).toBe('45%');
  });

  it('trims trailing zeros', () => {
    expect(formatNumber(2)).toBe('2');
    expect(formatNumber(2.47)).toBe('2.5');
  });
});

describe('windDirectionLabel', () => {
  it.each([
    [0, 'N'],
    [360, 'N'],
    [45, 'NE'],
    [180, 'S'],
    [289, 'WNW'],
    [-90, 'W']
  ])('maps %s° to %s', (degrees, expected) => {
    expect(windDirectionLabel(degrees)).toBe(expected);
  });
});

describe('formatPlaceSubtitle', () => {
  it('joins the defined parts', () => {
    expect(formatPlaceSubtitle({ region: 'Kyiv City', country: 'Ukraine' })).toBe(
      'Kyiv City, Ukraine'
    );
    expect(formatPlaceSubtitle({ country: 'Ukraine' })).toBe('Ukraine');
    expect(formatPlaceSubtitle({})).toBe('');
  });
});

describe('formatTimeAgo', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');

  it.each([
    [now - 20_000, 'just now'],
    [now + 5_000, 'just now'],
    [now - 5 * 60_000, '5 min ago'],
    [now - 59 * 60_000, '59 min ago'],
    [now - 125 * 60_000, '2 h ago']
  ])('formats %d', (timestamp, expected) => {
    expect(formatTimeAgo(timestamp, now)).toBe(expected);
  });
});

describe('describeTemperature', () => {
  it.each([
    [3.4, '3 degrees Celsius'],
    [-2.6, 'minus 3 degrees Celsius'],
    [-0.2, '0 degrees Celsius'],
    [1, '1 degree Celsius'],
    [-1.3, 'minus 1 degree Celsius'],
    [null, 'not available']
  ])('describes %s', (value, expected) => {
    expect(describeTemperature(value)).toBe(expected);
  });
});

describe('unit formatting', () => {
  it('formats wind and precipitation in the chosen units', async () => {
    const { formatPrecipitation, formatWindSpeed } = await import('./units');
    const imperial = {
      temperature: 'fahrenheit',
      windSpeed: 'mph',
      precipitation: 'inch',
      pressure: 'inhg'
    } as const;
    expect(formatWindSpeed(4.25, imperial)).toBe('4.3 mph');
    expect(formatPrecipitation(0.04, imperial)).toBe('0.04 in');
    expect(formatPrecipitation(1.2, { ...imperial, precipitation: 'mm' })).toBe('1.2 mm');
    expect(formatWindSpeed(null, imperial)).toBe('—');
    expect(describeTemperature(-4, 'fahrenheit')).toBe('minus 4 degrees Fahrenheit');
  });
});

describe('localDateTimeInTimeZone', () => {
  it("gives the place's local date and time in Open-Meteo's format", () => {
    const instant = new Date('2026-12-15T22:30:00Z');
    expect(localDateTimeInTimeZone(instant, 'Europe/Kyiv')).toBe('2026-12-16T00:30');
    expect(localDateTimeInTimeZone(instant, 'America/New_York')).toBe('2026-12-15T17:30');
    expect(localDateTimeInTimeZone(new Date('2026-12-16T00:05:00Z'), 'UTC')).toBe(
      '2026-12-16T00:05'
    );
  });

  it('returns null for an unknown time zone', () => {
    expect(localDateTimeInTimeZone(new Date(), 'Mars/Olympus')).toBeNull();
  });
});
