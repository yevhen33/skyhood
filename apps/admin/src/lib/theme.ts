export const THEME_COOKIE = 'skyhood-admin-theme';
export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export function parseTheme(value: string | undefined): Theme {
  return THEMES.find(theme => theme === value) ?? 'system';
}
