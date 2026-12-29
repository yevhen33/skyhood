// Counts visits with Vercel Web Analytics: no cookies, nothing stored in the browser. Its script and
// endpoint are on our own origin, so the CSP stays as it is. On only with VITE_COUNT_VISITS, which
// vite.config.ts sets for production: the test site would spend the free plan's events.
import { FORUM_PATH, isForumPath } from '../config/forumPaths';
import { withoutLanguage } from '../config/languagePaths';
import { STATIC_PAGES } from '../config/pageHead';

const SCRIPT_SRC = '/_vercel/insights/script.js';

interface VisitEvent {
  type: string;
  url: string;
}

type CounterCall = ['beforeSend', (event: VisitEvent) => VisitEvent];

declare global {
  interface Window {
    /** Calls that Vercel's script runs before it reports the first visit. */
    vaq?: CounterCall[];
  }
}

export function isVisitCounterEnabled(): boolean {
  return import.meta.env.VITE_COUNT_VISITS === 'true';
}

/**
 * The type of the page instead of its address. Which city someone looks at, their search, a friend's
 * username or a sign-in code never leave the browser with a visit; nor does a mistyped address.
 * The Referer header would repeat the full address, so vercel.json limits it to the origin.
 */
export function visitUrl(url: string): string {
  const { origin, pathname } = new URL(url);
  const path = withoutLanguage(pathname).replace(/\/+$/, '') || '/';
  if (path.startsWith('/search/')) return `${origin}/search/[id]`;
  if (path === '/unsubscribe') return `${origin}/unsubscribe`;
  if (path === '/account' || path.startsWith('/account/')) return `${origin}/account`;
  if (isForumPath(path)) return `${origin}${FORUM_PATH}`;
  return origin + (Object.hasOwn(STATIC_PAGES, path) ? path : '/404');
}

function loadScript(): void {
  window.vaq = [['beforeSend', event => ({ ...event, url: visitUrl(event.url) })]];
  const script = document.createElement('script');
  script.src = SCRIPT_SRC;
  // A blocked or missing script is fine: the visit isn't counted, and the app doesn't need it.
  script.async = true;
  document.head.append(script);
}

/** Starts after the page has loaded, so counting never delays the weather. */
export function initVisitCounter(): void {
  if (!isVisitCounterEnabled()) return;
  if (document.readyState === 'complete') loadScript();
  else window.addEventListener('load', loadScript, { once: true });
}
