import type { ReactElement } from 'react';
import { CARD, classNames } from '@skyhood/ui';
import type { CurrentWeather } from '../../api/types';
import {
  formatNumber,
  formatPercent,
  formatTemperature,
  windDirectionLabel
} from '../../lib/format';
import { describePressureTrend, uvLevel } from '../../lib/indices';
import { formatPressure, formatVisibility, formatWindSpeed } from '../../lib/units';
import { useUnits } from '../../store/unitsStore';
import { useT } from '../../i18n';
import { Icon, type IconName } from '../Icon/Icon';

interface Detail {
  icon: IconName;
  label: string;
  value: string;
  /** Left out when its data is missing. */
  note?: string | false | null;
}

interface DetailsCardProps {
  current: CurrentWeather;
  className?: string;
}

export function DetailsCard({ current, className }: DetailsCardProps): ReactElement {
  const t = useT();
  const text = t.current;
  const units = useUnits();
  const trend = describePressureTrend(current.pressureTrend);

  const details: Detail[] = [
    {
      icon: 'wind',
      label: text.wind,
      value: formatWindSpeed(current.windSpeed, units, t),
      note: [
        windDirectionLabel(current.windDirection, t),
        current.windGusts !== null && text.gusts(formatNumber(current.windGusts, 0, t))
      ]
        .filter(Boolean)
        .join(', ')
    },
    {
      icon: 'droplet',
      label: text.humidity,
      value: formatPercent(current.humidity),
      note: current.dewPoint !== null && text.dewPoint(formatTemperature(current.dewPoint))
    },
    {
      icon: 'gauge',
      label: text.pressure,
      value: formatPressure(current.pressure, units, t),
      note: trend && t.pressureTrend[trend]
    },
    {
      icon: 'uv',
      label: text.uvIndex,
      value: formatNumber(current.uvIndex, 0, t),
      note:
        current.uvIndex !== null && uvLevel(current.uvIndex, t).label.toLocaleLowerCase(t.locale)
    },
    {
      icon: 'eye',
      label: text.visibility,
      value: formatVisibility(current.visibility, units, t)
    },
    {
      icon: 'cloud',
      label: text.cloudCover,
      value: formatPercent(current.cloudCover)
    }
  ];

  return (
    <section aria-label={text.details} className={className}>
      <dl className="grid h-full grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-2">
        {details.map(detail => (
          <div key={detail.label} className={classNames(CARD, 'p-3 md:px-4')}>
            <dt className="flex items-center gap-2 text-sm text-text-secondary">
              <Icon name={detail.icon} size={16} className="shrink-0" />
              {detail.label}
            </dt>
            <dd>
              <span className="block text-lg font-medium">{detail.value}</span>
              {detail.note && <span className="block text-xs text-text-muted">{detail.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
