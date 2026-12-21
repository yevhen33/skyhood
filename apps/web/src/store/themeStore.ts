import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

// Keep in sync with public/theme-init.js, which applies the theme before first paint.
export const THEME_STORAGE_KEY = 'skyhood:theme';

const THEME_MODES: readonly unknown[] = ['light', 'dark', 'system'];

function isThemeMode(persisted: unknown): persisted is { mode: ThemeMode } {
  return (
    typeof persisted === 'object' &&
    persisted !== null &&
    'mode' in persisted &&
    THEME_MODES.includes(persisted.mode)
  );
}

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    set => ({
      mode: 'system',
      setMode: mode => set({ mode })
    }),
    {
      name: THEME_STORAGE_KEY,
      partialize: state => ({ mode: state.mode }),
      // An old or broken value would set data-theme to something no token matches.
      merge: (persisted, current) => ({
        ...current,
        mode: isThemeMode(persisted) ? persisted.mode : current.mode
      })
    }
  )
);

export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ResolvedTheme {
  if (mode === 'system') return prefersDark ? 'dark' : 'light';
  return mode;
}
