import type { ReactElement } from 'react';
import type { CopyState } from '../../hooks/useShare';
import { useT } from '../../i18n';
import { ToastArea } from '../ToastArea/ToastArea';

interface CopyMessageProps {
  state: CopyState;
}

/** Says whether the link was copied, where there is no share sheet. */
export function CopyMessage({ state }: CopyMessageProps): ReactElement {
  const t = useT();
  return (
    <ToastArea>
      <div role="status">
        {state !== 'idle' && (
          <p className="mt-2 rounded-lg border border-border bg-card px-6 py-4 text-sm text-text shadow-popover transition motion-reduce:transition-none starting:translate-y-2 starting:opacity-0">
            {state === 'copied' ? t.places.linkCopied : t.places.linkCopyFailed}
          </p>
        )}
      </div>
    </ToastArea>
  );
}
