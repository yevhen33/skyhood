import type { ReactElement } from 'react';
import { classNames } from '@skyhood/ui';
import { usePageT } from '../../i18n/pages';
import { formatTemperature } from '../../lib/format';
import type { UsualComparison } from '../../lib/usual';

/** Free room at both ends, as a share of the distance between the outer values. */
const MARGIN = 0.25;

/** Today's temperature next to the range of half of the usual days. */
export function UsualScale({ comparison }: { comparison: UsualComparison }): ReactElement {
  const text = usePageT().usualDay;
  const { today, low, high, difference } = comparison;
  const from = Math.min(today, low);
  const to = Math.max(today, high);
  const margin = (to - from) * MARGIN;
  const percent = (value: number) =>
    `${((value - from + margin) / (to - from + 2 * margin)) * 100}%`;

  return (
    <div>
      <div aria-hidden="true" className="relative mt-3 h-1.5 rounded-full bg-track">
        <div
          className="absolute inset-y-0 rounded-full bg-border-strong"
          style={{ left: percent(low), right: `calc(100% - ${percent(high)})` }}
        />
        <div
          className={classNames(
            'absolute top-1/2 size-3 -translate-1/2 rounded-full',
            difference > 0 ? 'bg-sun' : 'bg-accent'
          )}
          style={{ left: percent(today) }}
        />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <dt className="text-sm text-text-secondary">{text.today}</dt>
          <dd className="text-xl">{formatTemperature(today)}</dd>
        </div>
        <div>
          <dt className="text-sm text-text-secondary">{text.usually}</dt>
          <dd className="text-xl">{text.range(formatTemperature(low), formatTemperature(high))}</dd>
        </div>
      </dl>
    </div>
  );
}
