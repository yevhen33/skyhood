import { act, renderHook } from '@testing-library/react';
import { resolveTheme, THEME_STORAGE_KEY, useThemeStore } from './themeStore';
import { useApplyTheme } from '../hooks/useApplyTheme';

afterEach(() => {
  act(() => useThemeStore.setState({ mode: 'system' }));
  delete document.documentElement.dataset.theme;
});

describe('resolveTheme', () => {
  it('follows the OS only in system mode', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('useThemeStore', () => {
  it('defaults to system and persists the choice in the shape public/theme-init.js expects', () => {
    expect(useThemeStore.getState().mode).toBe('system');

    act(() => useThemeStore.getState().setMode('dark'));

    const saved = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? 'null');
    expect(saved.state).toEqual({ mode: 'dark' });
  });
});

describe('stored theme', () => {
  it.each([
    ['an unknown mode', { mode: 'auto' }],
    ['no mode', {}],
    ['not an object', 'dark']
  ])('falls back to system for %s', async (_case, state) => {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ state, version: 0 }));
    await act(() => useThemeStore.persist.rehydrate());
    expect(useThemeStore.getState().mode).toBe('system');
  });

  it('keeps a valid one', async () => {
    localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ state: { mode: 'dark' }, version: 0 })
    );
    await act(() => useThemeStore.persist.rehydrate());
    expect(useThemeStore.getState().mode).toBe('dark');
  });
});

describe('useApplyTheme', () => {
  it('writes the resolved theme to <html data-theme>', () => {
    renderHook(() => useApplyTheme());
    expect(document.documentElement.dataset.theme).toBe('light');

    act(() => useThemeStore.getState().setMode('dark'));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('reacts to OS changes in system mode', () => {
    let listener: (() => void) | undefined;
    const media = {
      matches: false,
      addEventListener: (_: string, cb: () => void) => {
        listener = cb;
      },
      removeEventListener: vi.fn()
    };
    vi.spyOn(window, 'matchMedia').mockReturnValue(media as unknown as MediaQueryList);

    renderHook(() => useApplyTheme());
    expect(document.documentElement.dataset.theme).toBe('light');

    media.matches = true;
    act(() => listener?.());
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
