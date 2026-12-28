export const REFRESH_INTERVAL_MS = 60_000;

type Page = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;

/** Calls `refresh` when the tab comes back into view, and every minute while it is visible. */
export function startAutoRefresh(page: Page, refresh: () => void): () => void {
  const refreshIfVisible = () => {
    if (page.visibilityState === 'visible') refresh();
  };
  const timer = setInterval(refreshIfVisible, REFRESH_INTERVAL_MS);
  page.addEventListener('visibilitychange', refreshIfVisible);
  return () => {
    clearInterval(timer);
    page.removeEventListener('visibilitychange', refreshIfVisible);
  };
}
