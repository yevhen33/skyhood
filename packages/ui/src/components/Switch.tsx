'use client';

import type { ComponentProps, ReactElement } from 'react';
import { classNames, FOCUS_RING } from './classNames.ts';

type SwitchProps = Omit<ComponentProps<'input'>, 'type' | 'role'>;

/** Turns something on or off at once. Its name comes from a <label> around it or aria-labelledby. */
export function Switch({ className, ...rest }: SwitchProps): ReactElement {
  return (
    <span className="relative flex h-8 w-13 shrink-0 items-center px-1.5">
      <input
        {...rest}
        type="checkbox"
        role="switch"
        className={classNames(
          'peer absolute inset-0 cursor-pointer appearance-none rounded-full border border-border-strong bg-card transition-colors checked:border-primary checked:bg-primary disabled:cursor-not-allowed disabled:opacity-40',
          FOCUS_RING,
          className
        )}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none relative size-5 rounded-full bg-border-strong transition peer-checked:translate-x-5 peer-checked:bg-on-primary"
      />
    </span>
  );
}
