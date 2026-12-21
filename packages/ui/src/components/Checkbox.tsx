'use client';

import { useId, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { classNames, FOCUS_RING } from './classNames.ts';

interface CheckboxProps extends Omit<ComponentProps<'input'>, 'type'> {
  /** Can hold a link. */
  label: ReactNode;
  error?: string;
}

/** A checkbox with its label and error. */
export function Checkbox({ label, error, id, className, ...rest }: CheckboxProps): ReactElement {
  const ownId = useId();
  const fieldId = id ?? ownId;
  return (
    <div className="grid gap-2 font-sans">
      <div className="flex items-start gap-3">
        <span className="relative flex size-5 shrink-0">
          <input
            {...rest}
            id={fieldId}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${fieldId}-error` : undefined}
            className={classNames(
              // The area to hit is larger than the box.
              'peer size-5 cursor-pointer appearance-none rounded-xs border border-border-strong bg-card transition-colors before:absolute before:-inset-3 checked:border-primary checked:bg-primary enabled:hover:border-text aria-invalid:border-danger',
              FOCUS_RING,
              className
            )}
          />
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 fill-none stroke-on-primary stroke-2 opacity-0 peer-checked:opacity-100">
            <path d="m5 10.5 3.5 3.5L15 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <label htmlFor={fieldId} className="cursor-pointer text-sm text-text">
          {label}
        </label>
      </div>
      {error && (
        <p id={`${fieldId}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
