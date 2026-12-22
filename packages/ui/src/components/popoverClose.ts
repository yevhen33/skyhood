'use client';

import { createContext, use } from 'react';

export const PopoverCloseContext = createContext<() => void>(() => {});

/** Closes the popover around the caller and returns focus to its button. */
export function usePopoverClose(): () => void {
  return use(PopoverCloseContext);
}
