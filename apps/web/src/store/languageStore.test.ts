import type * as LanguageStore from './languageStore';
import { LANGUAGE_STORAGE_KEY, useLanguageStore } from './languageStore';

describe('useLanguageStore', () => {
  it('persists the chosen language', () => {
    useLanguageStore.getState().setLanguage('ru');
    const stored = JSON.parse(localStorage.getItem(LANGUAGE_STORAGE_KEY) ?? 'null');
    expect(stored.state).toEqual({ language: 'ru' });
  });

  it('restores a stored language', async () => {
    localStorage.setItem(
      LANGUAGE_STORAGE_KEY,
      JSON.stringify({ state: { language: 'ru' }, version: 0 })
    );
    await useLanguageStore.persist.rehydrate();
    expect(useLanguageStore.getState().language).toBe('ru');
  });

  it.each(['/uk/search/702550', '/uk', '/search/702550?lang=uk'])(
    'follows the language of %s without changing the stored choice',
    async address => {
      const stored = JSON.stringify({ state: { language: 'ru' }, version: 0 });
      localStorage.setItem(LANGUAGE_STORAGE_KEY, stored);
      window.history.replaceState(null, '', address);
      vi.resetModules();
      const fresh = await vi.importActual<typeof LanguageStore>('./languageStore');
      window.history.replaceState(null, '', '/');
      expect(fresh.useLanguageStore.getState().language).toBe('uk');
      expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe(stored);
    }
  );

  it('keeps the language of the first link when nothing was chosen', async () => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    window.history.replaceState(null, '', '/uk/news');
    vi.resetModules();
    await vi.importActual('./languageStore');
    window.history.replaceState(null, '', '/');
    const stored = JSON.parse(localStorage.getItem(LANGUAGE_STORAGE_KEY) ?? 'null');
    expect(stored?.state).toEqual({ language: 'uk' });
  });

  it('keeps the choice while English stands in for it', () => {
    const { setLanguage, standInEnglish } = useLanguageStore.getState();
    setLanguage('uk');
    standInEnglish();
    expect(useLanguageStore.getState().language).toBe('en');
    const stored = () => JSON.parse(localStorage.getItem(LANGUAGE_STORAGE_KEY) ?? 'null').state;
    expect(stored()).toEqual({ language: 'uk' });
    setLanguage('en');
    expect(stored()).toEqual({ language: 'en' });
  });

  it('ignores an unsupported stored language', async () => {
    localStorage.setItem(
      LANGUAGE_STORAGE_KEY,
      JSON.stringify({ state: { language: 'xx' }, version: 0 })
    );
    await useLanguageStore.persist.rehydrate();
    expect(useLanguageStore.getState().language).toBe('en');
  });
});
