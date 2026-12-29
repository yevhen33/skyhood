import { loadedPageMessages, useLanguage, type PageMessages } from '.';
import { enPages } from './messages/en.pages';

/**
 * UI strings of the chat and the secondary pages (News, About, Privacy, 404…). Import it only from
 * modules that routeModules.ts loads with withPageMessages(), and from their components: it carries
 * the English texts, which must stay out of the initial bundle.
 */
export function usePageT(): PageMessages {
  return loadedPageMessages(useLanguage()) ?? enPages;
}
