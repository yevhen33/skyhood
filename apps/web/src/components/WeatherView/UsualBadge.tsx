import type { ReactElement } from 'react';
import { classNames, FOCUS_RING } from '@skyhood/ui';
import { useT } from '../../i18n';
import { Icon } from '../Icon/Icon';

interface UsualBadgeProps {
  /** Whole degrees, positive when it's warmer than usual. */
  difference: number;
  onOpen: () => void;
}

/** Tells about an unusually warm or cold day; opens the details. */
export function UsualBadge({ difference, onOpen }: UsualBadgeProps): ReactElement {
  const t = useT();
  return (
    // It takes the room beside the lower button (on phones) or the gap below (on wider screens), so
    // hardly anything moves when it appears.
    <div className="mt-1 flex md:-mb-3">
      <button
        type="button"
        aria-haspopup="dialog"
        className={classNames(
          'inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-sunken px-3 py-1 text-left text-sm font-medium',
          FOCUS_RING
        )}
        onClick={onOpen}>
        <Icon name={difference > 0 ? 'up' : 'down'} size={16} className="shrink-0" />
        {t.usual.difference(difference)}
      </button>
    </div>
  );
}
