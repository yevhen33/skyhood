import { useEffect, useState } from 'react';
import { startAutoRefresh } from '@/lib/autoRefresh';
import { fetchMenuCounts, type MenuCounts } from '@/lib/menuCounts';

/**
 * The counts from the server, kept current while the panel is open: Next.js keeps a layout as it is
 * between pages. Only the counts are loaded again, never the page, which may hold unsaved text.
 */
export function useMenuCounts(initial: MenuCounts): MenuCounts {
  const [loaded, setLoaded] = useState({ since: initial, counts: initial });
  useEffect(() => {
    let isCurrent = true;
    const stop = startAutoRefresh(document, () => {
      void fetchMenuCounts().then(counts => {
        if (isCurrent && counts) setLoaded({ since: initial, counts });
      });
    });
    return () => {
      isCurrent = false;
      stop();
    };
  }, [initial]);
  // An action rendered the layout again: its counts are newer.
  return loaded.since === initial ? loaded.counts : initial;
}
