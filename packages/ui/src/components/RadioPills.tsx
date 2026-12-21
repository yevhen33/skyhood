'use client';

import { useId, type ComponentProps, type ReactElement } from 'react';
import { classNames } from './classNames.ts';

interface RadioPillsProps {
  label: string;
  options: readonly { value: string; label: string }[];
  error?: string;
  required?: boolean;
  /** Goes to every radio button: name, ref and handlers, such as register() of react-hook-form. */
  inputProps: ComponentProps<'input'> & { name: string };
}

/** One answer out of a few, none picked at first. Each is a pill, and they wrap on small screens. */
export function RadioPills({
  label,
  options,
  error,
  required,
  inputProps
}: RadioPillsProps): ReactElement {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      aria-required={required}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      className="grid gap-2 font-sans">
      <p id={`${id}-label`} className="text-sm font-medium text-text">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map(option => (
          <label
            key={option.value}
            className={classNames(
              'relative flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-medium text-text transition-colors has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent hover:not-has-checked:bg-sunken',
              error ? 'border-danger' : 'border-border-strong'
            )}>
            <input
              {...inputProps}
              type="radio"
              value={option.value}
              // The description is also here: not every screen reader reads the one of a group.
              aria-describedby={error ? `${id}-error` : undefined}
              className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
