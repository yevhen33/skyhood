import { useLanguageStore } from '../store/languageStore';
import { en, type Messages } from './messages/en';
import type { PageMessages } from './messages/en.pages';
import type { Language } from './languages';

export type { Messages } from './messages/en';
export type { PageMessages } from './messages/en.pages';
export type { Language } from './languages';

// English ships in the main bundle; other dictionaries are separate chunks, so the default
// visitor doesn't download them.
const loaded: Partial<Record<Language, Messages>> = { en };

const loaders: Record<Exclude<Language, 'en'>, () => Promise<Messages>> = {
  uk: () => import('./messages/uk').then(module => module.uk),
  ru: () => import('./messages/ru').then(module => module.ru)
};

/** Fetches a language's dictionary once; resolves immediately when it's already here. */
export async function loadMessages(language: Language): Promise<void> {
  if (loaded[language]) return;
  if (language === 'en') return;
  loaded[language] = await loaders[language]();
}

// Texts of the secondary pages. English ones are bundled with those pages (./pages.ts).
const loadedPages: Partial<Record<Language, PageMessages>> = {};

const pageLoaders: Record<Exclude<Language, 'en'>, () => Promise<PageMessages>> = {
  uk: () => import('./messages/uk.pages').then(module => module.ukPages),
  ru: () => import('./messages/ru.pages').then(module => module.ruPages)
};

// Set once a secondary page was requested: from then on its texts must follow a language switch.
let arePageTextsNeeded = false;

/** Fetches the secondary pages' texts once; resolves immediately when they're already here. */
export async function loadPageMessages(language: Language): Promise<void> {
  arePageTextsNeeded = true;
  if (language === 'en' || loadedPages[language]) return;
  loadedPages[language] = await pageLoaders[language]();
}

/** Undefined for English and for texts that didn't load: the caller falls back to English. */
export function loadedPageMessages(language: Language): PageMessages | undefined {
  return loadedPages[language];
}

/**
 * The dictionary for `language`. Callers make sure it is loaded first (main.tsx before the first
 * render, changeLanguage before a switch); English stands in otherwise.
 */
export function messagesFor(language: Language): Messages {
  return loaded[language] ?? en;
}

// The language the user picked last; an earlier pick whose dictionary arrives later must not win.
let latestRequest: Language | undefined;

/** Loads the dictionary, then switches the UI, so there is never a half-translated frame. */
export async function changeLanguage(language: Language): Promise<void> {
  latestRequest = language;
  await loadMessages(language);
  if (arePageTextsNeeded) await loadPageMessages(language);
  if (latestRequest !== language) return;
  useLanguageStore.getState().setLanguage(language);
}

/**
 * The dictionary didn't load at the start: the app is in English, and says so in the settings, where
 * the language can be picked again. It also comes by itself with the connection.
 */
export function startInEnglish(): void {
  useLanguageStore.getState().standInEnglish();
  const retry = () => {
    const { unavailable } = useLanguageStore.getState();
    if (!unavailable) {
      window.removeEventListener('online', retry);
      return;
    }
    changeLanguage(unavailable).then(
      () => window.removeEventListener('online', retry),
      // Reported at the start already; the next connection is another chance.
      (error: unknown) => console.warn('Loading the language failed again', error)
    );
  };
  window.addEventListener('online', retry);
}

export function useLanguage(): Language {
  return useLanguageStore(state => state.language);
}

/** The UI strings for the selected language; components re-render when it changes. */
export function useT(): Messages {
  return messagesFor(useLanguage());
}
