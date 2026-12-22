import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const TEMPERATURE_UNITS = ['celsius', 'fahrenheit'] as const;
export const WIND_SPEED_UNITS = ['ms', 'kmh', 'mph'] as const;
export const PRECIPITATION_UNITS = ['mm', 'inch'] as const;

export const PRESSURE_UNITS = ['hpa', 'mmhg', 'inhg'] as const;

export type TemperatureUnit = (typeof TEMPERATURE_UNITS)[number];
export type WindSpeedUnit = (typeof WIND_SPEED_UNITS)[number];
export type PrecipitationUnit = (typeof PRECIPITATION_UNITS)[number];
export type PressureUnit = (typeof PRESSURE_UNITS)[number];

/** Values match Open-Meteo's temperature_unit / wind_speed_unit / precipitation_unit params. */
export interface Units {
  temperature: TemperatureUnit;
  windSpeed: WindSpeedUnit;
  precipitation: PrecipitationUnit;
  /** Open-Meteo has no parameter for it: lib/units.ts converts from hPa. */
  pressure: PressureUnit;
}

export const UNITS_STORAGE_KEY = 'skyhood:units';

// Countries where weather is reported in °F, mph and inches.
const IMPERIAL_REGIONS = new Set(['US', 'LR', 'MM']);
// °C but wind in mph.
const MPH_REGIONS = new Set(['GB']);
// Wind in metres per second is the norm in these languages' weather reports.
const MS_LANGUAGES = new Set(['uk', 'ru', 'be', 'kk', 'fi', 'sv', 'nb', 'nn', 'no', 'da', 'pl']);

// Pressure in millimetres of mercury is what weather reports and doctors use here.
const MMHG_REGIONS = new Set(['UA', 'BY', 'RU', 'KZ', 'KG', 'UZ', 'TJ', 'TM', 'AM', 'AZ', 'MD']);

export function defaultUnitsForLocale(locale: string): Units {
  let language = '';
  let region = '';
  try {
    const parsed = new Intl.Locale(locale).maximize();
    language = parsed.language;
    region = parsed.region ?? '';
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }

  if (IMPERIAL_REGIONS.has(region)) {
    return { temperature: 'fahrenheit', windSpeed: 'mph', precipitation: 'inch', pressure: 'inhg' };
  }
  if (MPH_REGIONS.has(region)) {
    return { temperature: 'celsius', windSpeed: 'mph', precipitation: 'mm', pressure: 'hpa' };
  }
  return {
    temperature: 'celsius',
    windSpeed: MS_LANGUAGES.has(language) ? 'ms' : 'kmh',
    precipitation: 'mm',
    pressure: MMHG_REGIONS.has(region) ? 'mmhg' : 'hpa'
  };
}

function browserLocale(): string {
  return typeof navigator === 'undefined' ? 'en' : navigator.language || 'en';
}

function pick<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.find(option => option === value) ?? fallback;
}

/** Keeps only valid stored values, so a corrupted or outdated entry can't break requests. */
export function sanitizeUnits(stored: unknown, fallback: Units): Units {
  const value = typeof stored === 'object' && stored !== null ? stored : {};
  const precipitation = pick(
    PRECIPITATION_UNITS,
    'precipitation' in value ? value.precipitation : undefined,
    fallback.precipitation
  );
  // Saved before pressure had a unit: people who chose millimetres don't want inches of mercury.
  const defaultPressure =
    fallback.pressure === 'inhg' && precipitation === 'mm' ? 'hpa' : fallback.pressure;
  return {
    temperature: pick(
      TEMPERATURE_UNITS,
      'temperature' in value ? value.temperature : undefined,
      fallback.temperature
    ),
    windSpeed: pick(
      WIND_SPEED_UNITS,
      'windSpeed' in value ? value.windSpeed : undefined,
      fallback.windSpeed
    ),
    precipitation,
    pressure: pick(
      PRESSURE_UNITS,
      'pressure' in value ? value.pressure : undefined,
      defaultPressure
    )
  };
}

interface UnitsState extends Units {
  setUnits: (units: Partial<Units>) => void;
}

export const useUnitsStore = create<UnitsState>()(
  persist(
    set => ({
      ...defaultUnitsForLocale(browserLocale()),
      setUnits: units => set(units)
    }),
    {
      name: UNITS_STORAGE_KEY,
      partialize: ({ temperature, windSpeed, precipitation, pressure }) => ({
        temperature,
        windSpeed,
        precipitation,
        pressure
      }),
      merge: (persisted, current) => ({ ...current, ...sanitizeUnits(persisted, current) })
    }
  )
);

/** The unit choices only (stable selector output for React). */
export function useUnits(): Units {
  const temperature = useUnitsStore(state => state.temperature);
  const windSpeed = useUnitsStore(state => state.windSpeed);
  const precipitation = useUnitsStore(state => state.precipitation);
  const pressure = useUnitsStore(state => state.pressure);
  return { temperature, windSpeed, precipitation, pressure };
}
