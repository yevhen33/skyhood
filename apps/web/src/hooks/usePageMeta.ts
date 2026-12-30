import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useRouteAnnouncerStore } from '../store/routeAnnouncerStore';
import { alternates, localizedPath } from '../config/languagePaths';
import { fullTitle } from '../config/pageHead';
import { useLanguage } from '../i18n';

export { APP_NAME } from '../config/pageHead';

let isFirstTitle = true;

/** Test helper: the next title is treated as the initial page load again. */
export function resetPageTitleState(): void {
  isFirstTitle = true;
}

/** Updates (or creates) a head element, so client-side navigation keeps one tag of each kind. */
function upsertHeadElement<K extends 'meta' | 'link'>(
  tag: K,
  selector: string,
  init: (element: HTMLElementTagNameMap[K]) => void,
  update: (element: HTMLElementTagNameMap[K]) => void
): void {
  let element = document.head.querySelector<HTMLElementTagNameMap[K]>(selector);
  if (!element) {
    element = document.createElement(tag);
    init(element);
    document.head.append(element);
  }
  update(element);
}

interface PageMetaOptions {
  noIndex?: boolean;
}

/**
 * Per-page head metadata:
 * - a unique document title (WCAG 2.4.2), announced to screen readers after client-side
 *   navigation (not on the initial load: the page is read anyway);
 * - the meta description, the canonical URL and the page's other languages, for search engines
 *   that render JS.
 *   Bots that don't run JS get the same tags from prerendered HTML (STATIC_PAGES, api/city-preview).
 *
 * `noIndex` keeps the page out of search engines. Every address answers 200 with the app, so a page
 * that doesn't exist has to say so itself.
 */
export function usePageMeta(
  pageTitle: string,
  description: string,
  { noIndex = false }: PageMetaOptions = {}
): void {
  const announce = useRouteAnnouncerStore(state => state.announce);
  // Without the language: that's the base of the router.
  const { pathname } = useLocation();
  const language = useLanguage();

  useEffect(() => {
    const title = fullTitle(pageTitle);
    // Before the comparison: a prerendered page already has its title.
    const isPageLoad = isFirstTitle;
    isFirstTitle = false;
    if (document.title === title) return;
    document.title = title;
    if (!isPageLoad) announce(title);
  }, [pageTitle, announce]);

  useEffect(() => {
    upsertHeadElement(
      'meta',
      'meta[name="description"]',
      meta => (meta.name = 'description'),
      meta => (meta.content = description)
    );
  }, [description]);

  useEffect(() => {
    const canonical = 'link[rel="canonical"]';
    const robots = 'meta[name="robots"]';
    document.head
      .querySelectorAll('link[rel="alternate"][hreflang]')
      .forEach(link => link.remove());
    if (noIndex) {
      document.head.querySelector(canonical)?.remove();
      upsertHeadElement(
        'meta',
        robots,
        meta => (meta.name = 'robots'),
        meta => (meta.content = 'noindex')
      );
      return;
    }
    document.head.querySelector(robots)?.remove();
    // Query strings and trailing slashes would otherwise count as separate pages.
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    upsertHeadElement(
      'link',
      canonical,
      link => (link.rel = 'canonical'),
      link => (link.href = window.location.origin + localizedPath(path, language))
    );
    for (const { hreflang, href } of alternates(path, window.location.origin)) {
      const link = document.createElement('link');
      link.rel = 'alternate';
      link.hreflang = hreflang;
      link.href = href;
      document.head.append(link);
    }
  }, [pathname, language, noIndex]);
}
