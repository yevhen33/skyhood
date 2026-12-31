import { useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const AREA_ID = 'toasts';

function getArea(): HTMLElement {
  const existing = document.getElementById(AREA_ID);
  if (existing) return existing;
  const area = document.createElement('div');
  area.id = AREA_ID;
  area.className =
    // Above the tab bar on phones.
    'pointer-events-none fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-4 z-30 flex flex-col items-center font-sans text-text';
  document.body.append(area);
  return area;
}

interface ToastAreaProps {
  children: ReactNode;
}

/**
 * Puts a message at the bottom of the screen, above the ones already there instead of over them.
 * The area lets clicks through: a message with buttons needs `pointer-events-auto`.
 */
export function ToastArea({ children }: ToastAreaProps): ReactElement {
  const [area] = useState(getArea);
  return createPortal(children, area);
}
