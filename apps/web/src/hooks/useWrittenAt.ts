import { useLanguage, useT } from '../i18n';
import { formatTimeAgo } from '../lib/format';
import { useNow } from './useNow';

const DAY_MS = 24 * 60 * 60 * 1000;

/** "5 minutes ago" on the first day, then the date. */
export function useWrittenAt(createdAt: string): string {
  const t = useT();
  const language = useLanguage();
  const now = useNow();
  const written = new Date(createdAt);
  return now.getTime() - written.getTime() < DAY_MS
    ? formatTimeAgo(written.getTime(), now.getTime(), t)
    : written.toLocaleDateString(language, { dateStyle: 'medium' });
}
