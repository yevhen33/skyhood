// The language of a page is the first part of its address: /uk/news, /ru/news; English has none.
// Dependency-free: used by the app, the build and the Vercel functions in api/.
import { DEFAULT_LANGUAGE, isLanguage, LANGUAGES, type Language } from '../i18n/languages.js';

/** Links shared before the languages had addresses name the language here: /search/702550?lang=uk. */
export const LANGUAGE_PARAM = 'lang';

/** Languages with a prefix of their own. */
export const PREFIXED_LANGUAGES = LANGUAGES.filter(language => language !== DEFAULT_LANGUAGE);

const PREFIX = new RegExp(`^/(${PREFIXED_LANGUAGES.join('|')})(?=/|$)`);

/** "/news" → "/uk/news". `path` has no language yet. */
export function localizedPath(path: string, language: Language): string {
  if (language === DEFAULT_LANGUAGE) return path;
  return path === '/' ? `/${language}` : `/${language}${path}`;
}

/** Undefined when the address names no language: then the reader's own one applies. */
export function pathLanguage(pathname: string): Language | undefined {
  const language = PREFIX.exec(pathname)?.[1];
  return isLanguage(language) ? language : undefined;
}

/** "/uk/news" → "/news". */
export function withoutLanguage(pathname: string): string {
  return pathname.replace(PREFIX, '') || '/';
}

/** The language an address asks for, also in the old way. */
export function addressLanguage(url: Pick<URL, 'pathname' | 'search'>): Language | undefined {
  const named = pathLanguage(url.pathname);
  if (named) return named;
  const old = new URLSearchParams(url.search).get(LANGUAGE_PARAM);
  return isLanguage(old) ? old : undefined;
}

export interface Alternate {
  hreflang: string;
  href: string;
}

/** The same page in every language, for search engines. x-default: for everyone else. */
export function alternates(path: string, origin: string): Alternate[] {
  return [
    ...LANGUAGES.map(language => ({
      hreflang: language,
      href: origin + localizedPath(path, language)
    })),
    { hreflang: 'x-default', href: origin + path }
  ];
}
