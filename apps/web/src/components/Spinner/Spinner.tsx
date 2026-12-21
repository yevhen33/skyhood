import type { ReactElement } from 'react';
import { useT } from '../../i18n';

const DELAYS = [
  '',
  '[animation-delay:var(--sky-stagger)]',
  '[animation-delay:calc(2*var(--sky-stagger))]'
];

/** Shown while the code of a page loads. */
export function Spinner(): ReactElement {
  const t = useT();
  return (
    <div role="status" data-loading className="grid justify-items-center gap-3 py-8">
      <span className="flex gap-2" aria-hidden="true">
        {DELAYS.map(delay => (
          <span key={delay} className={`size-2 animate-pulse rounded-full bg-accent ${delay}`} />
        ))}
      </span>
      <span className="text-sm text-text-muted">{t.common.loading}</span>
    </div>
  );
}
