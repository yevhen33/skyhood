import { useEffect, useState } from 'react';

/** With the bars of a mobile browser the page keeps more of the screen, with a keyboard less. */
const KEYBOARD_SHARE = 0.7;
/** The keyboard has slid in or out by then. */
const SETTLE_MS = 700;

/** The others open a picker, or nothing. */
const TYPED = ['email', 'number', 'password', 'search', 'tel', 'text', 'url'];

function takesText(element: EventTarget | null): boolean {
  if (element instanceof HTMLInputElement) {
    return TYPED.includes(element.type) && !element.readOnly;
  }
  if (element instanceof HTMLTextAreaElement) return !element.readOnly;
  return element instanceof HTMLElement && element.isContentEditable;
}

/** Nothing is remembered: a height from before a turn of the phone would be wrong after it. */
function isKeyboardOpen(): boolean {
  if (!takesText(document.activeElement)) return false;
  const { screen, visualViewport: viewport, innerWidth, innerHeight } = window;
  // Zooming in makes the visible part smaller as well.
  const height = viewport ? viewport.height * viewport.scale : innerHeight;
  // Some phones give the same width and height of the screen however they are held.
  const short = Math.min(screen.width, screen.height);
  const long = Math.max(screen.width, screen.height);
  return height < KEYBOARD_SHARE * (innerWidth > short ? short : long);
}

/**
 * Whether the keyboard of a phone is open, or about to be. No browser says it everywhere: a field
 * with the focus opens it, but it can be closed and opened again while the field keeps the focus, and
 * only the height that is left of the screen tells.
 */
export function useKeyboardOpen(): boolean {
  const [isOpen, setIsOpen] = useState(isKeyboardOpen);

  useEffect(() => {
    let timer: number | undefined;
    const settle = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = undefined;
        setIsOpen(isKeyboardOpen());
      }, SETTLE_MS);
    };
    const onFocusIn = (event: FocusEvent) => {
      // At once, or the first thing to be seen is what the keyboard lifts.
      if (takesText(event.target)) setIsOpen(true);
      settle();
    };
    const onResize = () => {
      if (isKeyboardOpen()) setIsOpen(true);
      // On its way in or out the height says little.
      else if (timer === undefined) setIsOpen(false);
    };

    const viewport = window.visualViewport ?? window;
    viewport.addEventListener('resize', onResize);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', settle);
    return () => {
      window.clearTimeout(timer);
      viewport.removeEventListener('resize', onResize);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', settle);
    };
  }, []);

  return isOpen;
}
