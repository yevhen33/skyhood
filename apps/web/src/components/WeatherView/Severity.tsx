import type { ReactElement, ReactNode } from 'react';
import { classNames } from '@skyhood/ui';
import type { Severity } from '../../lib/indices';

// Utilities are found only in .tsx files (src/styles/app.css), so the class names live here.
const TEXT_COLORS: Record<Severity, string> = {
  good: 'text-good',
  moderate: 'text-warning',
  poor: 'text-danger'
};

const BAR_COLORS: Record<Severity, string> = {
  good: 'bg-good',
  moderate: 'bg-sun',
  poor: 'bg-danger'
};

interface IndexBarProps {
  /** Percent of the scale, clamped to 0–100. */
  value: number;
  severity: Severity;
}

/** Where a value sits on its scale. Decorative: the number next to it says the same. */
export function IndexBar({ value, severity }: IndexBarProps): ReactElement {
  const position = `${Math.min(Math.max(value, 0), 100)}%`;
  return (
    <div aria-hidden="true" className="relative mt-3 h-1.5 rounded-full bg-track">
      <div
        className={classNames('h-full rounded-full', BAR_COLORS[severity])}
        style={{ width: position }}
      />
      <div
        className="absolute top-1/2 size-3 -translate-1/2 rounded-full border-2 border-text bg-card"
        style={{ left: position }}
      />
    </div>
  );
}

interface SeverityTextProps {
  severity: Severity;
  className?: string;
  children: ReactNode;
}

/** Text in the color of its level. */
export function SeverityText({ severity, className, children }: SeverityTextProps): ReactElement {
  return <span className={classNames(className, TEXT_COLORS[severity])}>{children}</span>;
}
