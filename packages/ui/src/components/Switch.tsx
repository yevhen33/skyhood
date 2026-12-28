'use client';

import type { ComponentProps, ReactElement } from 'react';
import { classNames, FOCUS_RING } from './classNames.ts';

type SwitchProps = Omit<ComponentProps<'input'>, 'type' | 'role'>;

/**
 * Turns something on or off at once. Its name comes from a <label> around it or aria-labelledby.
 * The borders are for high contrast modes, which show them and drop the backgrounds.
 */
export function Switch({ className, ...rest }: SwitchProps): ReactElement {
  return (
    <span className="relative flex h-8 w-13 shrink-0 items-center p-1">
      <input
        {...rest}
        type="checkbox"
        role="switch"
        className={classNames(
          // The size too: Safari doesn't stretch an input between its insets.
          'peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full border border-transparent bg-border-strong transition-colors checked:bg-primary disabled:cursor-not-allowed disabled:opacity-40',
          FOCUS_RING,
          className
        )}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none relative size-6 rounded-full border border-transparent bg-on-primary transition-transform peer-checked:translate-x-5"
      />
    </span>
  );
}
