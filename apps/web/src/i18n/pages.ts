import { useEffect, useSyncExternalStore } from 'react';
import { loadedPageMessages, loadPageMessages, useLanguage, type PageMessages } from '.';
import { enPages } from './messages/en.pages';

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const tellListeners = (): void => listeners.forEach(listener => listener());

/**
 * UI strings of the chat and the secondary pages (News, About, Privacy, 404…). Import it only from
 * modules that routeModules.ts loads with withPageMessages(), and from their components: it carries
 * the English texts, which must stay out of the initial bundle.
 */
export function usePageT(): PageMessages {
  const language = useLanguage();
  const texts = useSyncExternalStore(subscribe, () => loadedPageMessages(language));
  const isMissing = language !== 'en' && !texts;

  // They didn't load with the module. English stands in, and the chat would keep it all day.
  useEffect(() => {
    if (!isMissing) {
      // They may have come with another page: whoever still shows English looks again.
      tellListeners();
      return;
    }
    const retry = () => {
      loadPageMessages(language).then(tellListeners, (error: unknown) =>
        // Reported at the first failure already; the next connection is another chance.
        console.warn('Loading the page texts failed again', error)
      );
    };
    retry();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [isMissing, language]);

  return texts ?? enPages;
}
