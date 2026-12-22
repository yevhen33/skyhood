import type { ReactElement } from 'react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useT } from '../../i18n';
import { Notice } from '../Notice/Notice';

/**
 * Always mounted and in the accessibility tree, so the live region exists before the connection
 * drops (a hidden one isn't announced). Online it's an empty sr-only box: no space, no grid gap.
 */
export function OfflineNotice({ className }: { className?: string }): ReactElement {
  const isOnline = useOnlineStatus();
  const t = useT();
  return (
    <div role="status" className={isOnline ? 'sr-only' : className}>
      {!isOnline && (
        <Notice icon="info" title={t.offlineNotice.title} text={t.offlineNotice.text} />
      )}
    </div>
  );
}
