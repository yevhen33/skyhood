import {
  startTransition,
  useLayoutEffect,
  useState,
  type ReactElement,
  type ReactNode
} from 'react';
import { Router, UNSAFE_createBrowserHistory as createBrowserHistory } from 'react-router';
import {
  LANGUAGE_PARAM,
  localizedPath,
  pathLanguage,
  withoutLanguage
} from '../config/languagePaths';
import type { Language } from '../i18n';
import { useLanguageStore } from '../store/languageStore';

/** Puts the language into the current address, in place: "back" doesn't lead to the old one. */
function putInAddress(language: Language): boolean {
  const { pathname, search, hash } = window.location;
  const path = localizedPath(withoutLanguage(pathname), language);
  const params = new URLSearchParams(search);
  const hasOldParam = params.has(LANGUAGE_PARAM);
  if (path === pathname && !hasOldParam) return false;
  params.delete(LANGUAGE_PARAM);
  // Other queries stay as they were written.
  const query = hasOldParam ? (params.toString() ? `?${params}` : '') : search;
  // The state is the router's: it tells how far "back" can go.
  // With the origin: "//news" alone would mean another site, which the browser refuses.
  const url = window.location.origin + path + query + hash;
  window.history.replaceState(window.history.state, '', url);
  return true;
}

interface LanguageRouterProps {
  children: ReactNode;
}

/**
 * BrowserRouter with the language as its base: the pages and their links know addresses without a
 * language, such as /news. BrowserRouter itself can't change its base without an empty screen.
 */
export function LanguageRouter({ children }: LanguageRouterProps): ReactElement {
  const [history] = useState(() => {
    putInAddress(useLanguageStore.getState().language);
    return createBrowserHistory({ v5Compat: true });
  });
  const [{ action, location }, setCurrent] = useState(() => ({
    action: history.action,
    location: history.location
  }));

  useLayoutEffect(() => {
    const stopListening = history.listen(update => {
      // "Back" can lead to a page that was open in another language.
      putInAddress(useLanguageStore.getState().language);
      startTransition(() => setCurrent({ action: update.action, location: history.location }));
    });
    const unsubscribe = useLanguageStore.subscribe(({ language }) => {
      if (putInAddress(language)) {
        setCurrent(current => ({ ...current, location: history.location }));
      }
    });
    return () => {
      stopListening();
      unsubscribe();
    };
  }, [history]);

  // From the address, not from the setting: for a moment they differ, and a base that isn't in the
  // address leaves the screen empty.
  const base = pathLanguage(location.pathname);
  return (
    <Router
      basename={base ? `/${base}` : '/'}
      location={location}
      navigationType={action}
      navigator={history}>
      {children}
    </Router>
  );
}
