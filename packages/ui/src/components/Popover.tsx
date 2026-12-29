'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode
} from 'react';
import { Button } from './Button.tsx';
import { classNames, ICON_BUTTON } from './classNames.ts';
import { PopoverCloseContext } from './popoverClose.ts';

interface PopoverProps {
  /** What the button shows. */
  trigger: ReactNode;
  /** Names the panel, and the button too unless `triggerLabel` is set. */
  label: string;
  triggerLabel?: string;
  align?: 'start' | 'end';
  /** Which side the panel opens toward. 'up' suits a trigger near the bottom of the screen. */
  placement?: 'down' | 'up';
  /** `icon`: a round icon button, for a menu of actions next to a list item. */
  variant?: 'button' | 'icon';
  /** Opens under the bar the button is in, not under the button: for a narrow screen. */
  isUnderBar?: boolean;
  /** Items that act and should close the panel call usePopoverClose(). */
  children: ReactNode;
}

/** A button that opens a panel under it. Closes on Escape, an outside click or when focus leaves. */
export function Popover({
  trigger,
  label,
  triggerLabel = label,
  align = 'start',
  placement = 'down',
  variant = 'button',
  isUnderBar = false,
  children
}: PopoverProps): ReactElement {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    // At the end of a list that scrolls, the panel would be cut off.
    panelRef.current?.scrollIntoView({ block: 'nearest' });
    function handlePointerDown(event: PointerEvent): void {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    }
    // Safari doesn't focus a clicked button, so focus may be outside the popover and its own
    // keydown never fires: Escape is caught on the document too.
    function handleDocumentKeyDown(event: globalThis.KeyboardEvent): void {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (rootRef.current?.contains(document.activeElement)) return;
      setIsOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleDocumentKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleDocumentKeyDown);
    };
  }, [isOpen]);

  const close = () => {
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || !isOpen) return;
    // A dialog around the popover stays open.
    event.preventDefault();
    event.stopPropagation();
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    // No related target means the click landed on plain text, possibly inside the panel.
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      setIsOpen(false);
    }
  };

  return (
    // Escape is handled for the whole popover, wherever focus is inside it.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={rootRef}
      className={classNames('inline-block', !isUnderBar && 'relative')}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}>
      {variant === 'icon' ? (
        <button
          ref={triggerRef}
          type="button"
          className={ICON_BUTTON}
          aria-label={triggerLabel}
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          onClick={() => setIsOpen(!isOpen)}>
          {trigger}
        </button>
      ) : (
        <Button
          ref={triggerRef}
          variant="secondary"
          aria-label={triggerLabel}
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          onClick={() => setIsOpen(!isOpen)}>
          {trigger}
        </Button>
      )}
      {isOpen && (
        <div
          ref={panelRef}
          id={panelId}
          role="group"
          aria-label={label}
          className={classNames(
            'absolute z-10 w-max max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-card font-sans text-text shadow-popover transition motion-reduce:transition-none starting:opacity-0',
            placement === 'up'
              ? 'bottom-full mb-2 starting:translate-y-1'
              : 'top-full mt-2 starting:-translate-y-1',
            variant === 'icon' ? 'p-2' : 'p-6',
            align === 'end' ? (isUnderBar ? 'right-4' : 'right-0') : 'left-0'
          )}>
          <PopoverCloseContext value={close}>{children}</PopoverCloseContext>
        </div>
      )}
    </div>
  );
}
