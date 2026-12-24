import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { addressLanguage } from '../config/languagePaths';
import { detectLanguage, isLanguage, type Language } from '../i18n/languages';

export const LANGUAGE_STORAGE_KEY = 'skyhood:language';

interface LanguageState {
  language: Language;
  /** The chosen language when its texts didn't load at the start; English stands in for it. */
  unavailable?: Language;
  setLanguage: (language: Language) => void;
  standInEnglish: () => void;
}

function browserLocale(): string | undefined {
  return typeof navigator === 'undefined' ? undefined : navigator.language;
}

/**
 * An address that names a language wins over the stored choice, but doesn't change it: a link from a
 * friend is for this visit. Read once: later the address follows the language (LanguageRouter).
 */
const linkedLanguage = typeof window === 'undefined' ? undefined : addressLanguage(window.location);

let storedChoice: Language | undefined;

export const useLanguageStore = create<LanguageState>()(
  persist(
    set => ({
      // First visit: follow the browser. After that the stored choice wins.
      language: linkedLanguage ?? detectLanguage(browserLocale()),
      setLanguage: language => {
        storedChoice = language;
        set({ language, unavailable: undefined });
      },
      standInEnglish: () => set(state => ({ language: 'en', unavailable: state.language }))
    }),
    {
      name: LANGUAGE_STORAGE_KEY,
      // The next visit tries the choice again.
      partialize: ({ language, unavailable }) => ({
        language: unavailable ? (storedChoice ?? unavailable) : language
      }),
      // A corrupted or no-longer-supported stored value falls back to the detected language.
      merge: (persisted, current) => {
        const stored =
          typeof persisted === 'object' && persisted !== null && 'language' in persisted
            ? persisted.language
            : undefined;
        storedChoice = isLanguage(stored) ? stored : undefined;
        return storedChoice && !linkedLanguage ? { ...current, language: storedChoice } : current;
      }
    }
  )
);

// Without a choice of their own, people keep the language they came with. Otherwise the installed app
// or the return from Google would switch them to the browser's, and the settings would show their
// language as chosen already.
if (linkedLanguage && !storedChoice) useLanguageStore.getState().setLanguage(linkedLanguage);
