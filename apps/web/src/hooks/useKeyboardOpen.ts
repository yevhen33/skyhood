import { useEffect, useState } from 'react';

/** The bars of a mobile browser come and go too, but none is as tall as a keyboard. */
const KEYBOARD_MIN_HEIGHT = 150;

const NO_TEXT = [
  'button',
  'checkbox',
  'color',
  'file',
  'image',
  'radio',
  'range',
  'reset',
  'submit'
];

function takesText(element: EventTarget | null): boolean {
  if (element instanceof HTMLInputElement) return !NO_TEXT.includes(element.type);
  return (
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLElement && element.isContentEditable)
  );
}

/**
 * Whether the keyboard of a phone is open, or about to be. No browser says it everywhere: a field
 * with the focus opens it, but it can be closed and opened again while the field keeps the focus, and
 * only the height of the screen that is left tells.
 */
export function useKeyboardOpen(): boolean {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    // Zooming in makes the visible part smaller as well.
    const measure = () => (viewport ? viewport.height * viewport.scale : window.innerHeight);
    let width = window.innerWidth;
    let fullHeight = measure();
    let isShrunk = false;

    const onResize = () => {
      const height = measure();
      if (window.innerWidth !== width) {
        // Turned on its side.
        width = window.innerWidth;
        fullHeight = height;
        isShrunk = false;
        return;
      }
      const wasShrunk = isShrunk || height - fullHeight > KEYBOARD_MIN_HEIGHT;
      fullHeight = Math.max(fullHeight, height);
      isShrunk = fullHeight - height > KEYBOARD_MIN_HEIGHT;
      if (isShrunk) setIsOpen(takesText(document.activeElement));
      else if (wasShrunk) setIsOpen(false);
    };
    const onFocusIn = (event: FocusEvent) => {
      if (takesText(event.target)) setIsOpen(true);
    };
    const onFocusOut = (event: FocusEvent) => {
      // While the keyboard slides away, the resize at its end is the answer.
      if (!isShrunk && !takesText(event.relatedTarget)) setIsOpen(false);
    };

    const target = viewport ?? window;
    target.addEventListener('resize', onResize);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      target.removeEventListener('resize', onResize);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  return isOpen;
}
