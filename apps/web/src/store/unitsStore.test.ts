import {
  defaultUnitsForLocale,
  sanitizeUnits,
  UNITS_STORAGE_KEY,
  useUnitsStore
} from './unitsStore';
import { METRIC_UNITS } from '../api/openMeteo';

describe('defaultUnitsForLocale', () => {
  it.each([
    [
      'en-US',
      { temperature: 'fahrenheit', windSpeed: 'mph', precipitation: 'inch', pressure: 'inhg' }
    ],
    ['en-GB', { temperature: 'celsius', windSpeed: 'mph', precipitation: 'mm', pressure: 'hpa' }],
    ['uk-UA', { temperature: 'celsius', windSpeed: 'ms', precipitation: 'mm', pressure: 'mmhg' }],
    ['uk', { temperature: 'celsius', windSpeed: 'ms', precipitation: 'mm', pressure: 'mmhg' }],
    ['de-DE', { temperature: 'celsius', windSpeed: 'kmh', precipitation: 'mm', pressure: 'hpa' }],
    ['fr', { temperature: 'celsius', windSpeed: 'kmh', precipitation: 'mm', pressure: 'hpa' }],
    // "en" alone maximises to en-Latn-US.
    [
      'en',
      { temperature: 'fahrenheit', windSpeed: 'mph', precipitation: 'inch', pressure: 'inhg' }
    ],
    [
      'not a locale!',
      { temperature: 'celsius', windSpeed: 'kmh', precipitation: 'mm', pressure: 'hpa' }
    ]
  ])('%s', (locale, expected) => {
    expect(defaultUnitsForLocale(locale)).toEqual(expected);
  });
});

describe('sanitizeUnits', () => {
  it('keeps valid values and replaces invalid or missing ones with the fallback', () => {
    expect(
      sanitizeUnits({ temperature: 'kelvin', windSpeed: 'kmh', extra: 1 }, METRIC_UNITS)
    ).toEqual({ ...METRIC_UNITS, windSpeed: 'kmh' });
    expect(sanitizeUnits(null, METRIC_UNITS)).toEqual(METRIC_UNITS);
    expect(sanitizeUnits('garbage', METRIC_UNITS)).toEqual(METRIC_UNITS);
  });
});

describe('useUnitsStore', () => {
  it('gives people with saved units the default pressure of their region', () => {
    const saved = { temperature: 'celsius', windSpeed: 'kmh', precipitation: 'mm' };
    expect(sanitizeUnits(saved, defaultUnitsForLocale('uk'))).toEqual({
      ...saved,
      pressure: 'mmhg'
    });
  });

  it('persists the choice', () => {
    useUnitsStore.getState().setUnits({ temperature: 'fahrenheit' });
    const saved = JSON.parse(localStorage.getItem(UNITS_STORAGE_KEY) ?? '{}');
    expect(saved.state).toEqual({
      temperature: 'fahrenheit',
      windSpeed: 'ms',
      precipitation: 'mm',
      pressure: 'hpa'
    });
  });

  it('ignores corrupted stored values on rehydrate', async () => {
    localStorage.setItem(
      UNITS_STORAGE_KEY,
      JSON.stringify({ state: { temperature: 'kelvin', windSpeed: 'kmh' }, version: 0 })
    );
    await useUnitsStore.persist.rehydrate();
    const { temperature, windSpeed, precipitation } = useUnitsStore.getState();
    expect({ temperature, windSpeed, precipitation }).toEqual({
      temperature: 'celsius',
      windSpeed: 'kmh',
      precipitation: 'mm'
    });
  });
});
