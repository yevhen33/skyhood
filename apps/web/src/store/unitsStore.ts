import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { defaultUnitsForLocale, sanitizeUnits, type Units } from '../lib/unitDefaults';

export * from '../lib/unitDefaults';

export const UNITS_STORAGE_KEY = 'skyhood:units';

function browserLocale(): string {
  return typeof navigator === 'undefined' ? 'en' : navigator.language || 'en';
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
