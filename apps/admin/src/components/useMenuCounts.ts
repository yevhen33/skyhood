import { useEffect, useRef, useState } from 'react';
import { startAutoRefresh } from '@/lib/autoRefresh';
import { fetchMenuCounts, mergeCounts, type MenuCounts } from '@/lib/menuCounts';

/**
 * The counts from the server, kept current while the panel is open and on every change of `path`:
 * Next.js keeps a layout as it is between pages. Only the counts are loaded again, never the page,
 * which may hold unsaved text.
 */
export function useMenuCounts(initial: MenuCounts, path: string): MenuCounts {
  const [loaded, setLoaded] = useState({ since: initial, counts: initial });
  const loadedPath = useRef(path);
  useEffect(() => {
    // Only the answer to the latest request counts: an older one may arrive after it.
    let latest = 0;
    const refresh = () => {
      const request = ++latest;
      void fetchMenuCounts().then(counts => {
        if (request !== latest || !counts) return;
        setLoaded(shown => ({
          since: initial,
          counts: mergeCounts(shown.since === initial ? shown.counts : initial, counts)
        }));
      });
    };
    if (loadedPath.current !== path) {
      loadedPath.current = path;
      refresh();
    }
    const stop = startAutoRefresh(document, refresh);
    return () => {
      latest = -1;
      stop();
    };
  }, [initial, path]);
  // An action rendered the layout again: its counts are newer.
  return loaded.since === initial ? loaded.counts : initial;
}
