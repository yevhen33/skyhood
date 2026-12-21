import { loadedPageMessages, useLanguage, type PageMessages } from '.';
import { enPages } from './messages/en.pages';

/**
 * UI strings of the News, About, Privacy, Terms and 404 pages. Import it only from those pages,
 * their components and modules that routeModules.ts loads with withPageMessages(): it carries the English texts, which must stay out of the initial bundle.
 */
export function usePageT(): PageMessages {
  return loadedPageMessages(useLanguage()) ?? enPages;
}
