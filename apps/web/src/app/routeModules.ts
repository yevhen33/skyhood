import { loadPageMessages } from '../i18n';
import { reportError } from '../lib/monitoring';
import { useLanguageStore } from '../store/languageStore';

/** Loads a page together with its texts, so it never shows up in the wrong language first. */
async function withPageMessages<T>(page: Promise<T>): Promise<T> {
  const { language } = useLanguageStore.getState();
  const texts = loadPageMessages(language).catch((error: unknown) =>
    // The page still opens, in English.
    reportError('Failed to load page texts', error, { language })
  );
  const [module] = await Promise.all([page, texts]);
  return module;
}

/**
 * Lazy route modules. A loaded module comes from the ES module cache, so prefetching early just
 * makes the later render instant.
 */
export const routeModules = {
  search: () => import('../pages/SearchPage/SearchPage'),
  city: () => import('../pages/CityPage/CityPage'),
  news: () => withPageMessages(import('../pages/NewsPage/NewsPage')),
  about: () => withPageMessages(import('../pages/AboutPage/AboutPage')),
  privacy: () => withPageMessages(import('../pages/PrivacyPage/PrivacyPage')),
  terms: () => withPageMessages(import('../pages/TermsPage/TermsPage')),
  account: () => withPageMessages(import('../pages/AccountPage/AccountPage')),
  accountSettings: () => withPageMessages(import('../pages/SettingsPage/SettingsPage')),
  friends: () => withPageMessages(import('../pages/FriendsPage/FriendsPage')),
  forum: () => withPageMessages(import('../pages/ForumPage/ForumPage')),
  forumThread: () => withPageMessages(import('../pages/ForumPage/ThreadPage')),
  forumForm: () => withPageMessages(import('../pages/ForumPage/ThreadFormPage')),
  unsubscribe: () => withPageMessages(import('../pages/UnsubscribePage/UnsubscribePage')),
  notFound: () => withPageMessages(import('../pages/NotFoundPage/NotFoundPage'))
} as const;

/** Parts of a page that show up after a click or once their data is there. */
export const lazyModules = {
  searchPanel: () => import('../components/SearchBox/SearchPanel'),
  settingsPanel: () => import('../components/SettingsMenu/SettingsPanel'),
  settingsSheet: () => import('../components/SettingsMenu/SettingsSheet'),
  loadedWeather: () => import('../components/WeatherView/LoadedWeather'),
  nearbyNews: () => withPageMessages(import('../components/NearbyNews/NearbyNews')),
  forumWeek: () => withPageMessages(import('../components/WeekCard/WeekCard')),
  otherCities: () => withPageMessages(import('../components/OtherCities/OtherCities')),
  allCities: () => withPageMessages(import('../components/OtherCities/AllCities')),
  rainMap: () => withPageMessages(import('../components/RainMap/RainMap')),
  chat: () => withPageMessages(import('../components/ChatInbox/ChatInbox')),
  usualDetails: () => withPageMessages(import('../components/UsualDialog/UsualDetails'))
} as const;

const PATH_MODULES: Record<string, keyof typeof routeModules> = {
  '/search': 'search',
  '/news': 'news',
  '/about': 'about',
  '/privacy': 'privacy',
  '/terms': 'terms',
  '/account': 'account',
  '/forum': 'forum'
};

export function prefetch(name: string, load: () => Promise<unknown>): void {
  load().catch((error: unknown) => {
    // A failed prefetch is harmless: opening the page loads it again, and the error boundary reports it.
    console.warn(`Prefetching ${name} failed`, error);
  });
}

/** Warm the chunk for a nav link on hover/focus, before the click. */
export function prefetchRoute(path: string): void {
  const name = PATH_MODULES[path];
  if (name) prefetch(name, routeModules[name]);
}

/** On a slow phone the browser is idle while the forecast downloads: these would slow it down. */
const PREFETCH_DELAY_MS = 3000;

/**
 * Search → City is the main flow: fetch it once the first screen had time to load. Returns a function
 * that cancels it.
 */
export function prefetchLikelyRoutes(): () => void {
  let idleId: number | undefined;
  const run = () => {
    prefetch('search', routeModules.search);
    prefetch('city', routeModules.city);
    prefetch('search panel', lazyModules.searchPanel);
    // Brings the panel along.
    prefetch('settings', lazyModules.settingsSheet);
  };
  const timer = setTimeout(() => {
    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(run, { timeout: 5000 });
    } else run();
  }, PREFETCH_DELAY_MS);
  return () => {
    clearTimeout(timer);
    if (idleId !== undefined) window.cancelIdleCallback(idleId);
  };
}
