'use client';

import { useId, type ReactElement } from 'react';

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Language of the label when it isn't the page's. */
  lang?: string;
}

interface SegmentedControlProps<T extends string> {
  legend: string;
  /** For screen readers only, where the options speak for themselves. */
  isLegendHidden?: boolean;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** One choice out of a few: radio buttons drawn as a single pill. Arrow keys work natively. */
export function SegmentedControl<T extends string>({
  legend,
  isLegendHidden,
  options,
  value,
  onChange
}: SegmentedControlProps<T>): ReactElement {
  const name = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0 font-sans">
      <legend className={isLegendHidden ? 'sr-only' : 'mb-2 p-0 text-sm font-medium text-text'}>
        {legend}
      </legend>
      <div className="flex rounded-full border border-border bg-sunken p-1">
        {options.map(option => (
          <label
            key={option.value}
            className="relative flex min-h-11 flex-auto cursor-pointer items-center justify-center rounded-full px-2 text-center text-sm text-text-secondary transition-colors has-checked:bg-primary has-checked:font-medium has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent hover:not-has-checked:text-text md:min-h-9">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
            />
            <span lang={option.lang}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
