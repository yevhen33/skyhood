'use client';

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button.tsx';
import { classNames, FULL_SCREEN_QUERY } from './classNames.ts';
import { IconButton } from './IconButton.tsx';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Text of the button that closes the dialog. Not shown when dismissible is false. */
  closeLabel?: string;
  /** Shown instead of that text, which stays the name of the button. */
  closeIcon?: ReactNode;
  /**
   * Whether the backdrop, a pull-down, the header button or Escape close it (default true). False
   * for a dialog that needs an explicit choice, so none of those dismiss it; close it with `open`.
   */
  dismissible?: boolean;
  /**
   * For a field with results under it: on phones the sheet keeps one height, down to the keyboard,
   * whatever it holds. Otherwise its size would change with every letter.
   */
  hasSearch?: boolean;
  /**
   * For content with a scrolling part of its own, such as a chat. It gets the height that is left, so
   * that only this part scrolls: the content has to be a flex column with `min-h-0`.
   */
  hasOwnScroll?: boolean;
  /**
   * For a chat: on phones it covers the screen down to the keyboard, so that opening the keyboard moves
   * only the bottom edge. Together with `hasOwnScroll`.
   */
  isFullScreenOnPhone?: boolean;
  /** Buttons between the title and the one that closes the dialog, for a dialog that covers a phone. */
  headerActions?: ReactNode;
  children: ReactNode;
}

/** A downward flick faster than this (px/ms) closes the sheet wherever it is released. */
const FLICK_VELOCITY = 0.5;
/** A finger that stopped this long before letting go was holding, not flicking. */
const FLICK_MAX_PAUSE_MS = 80;
/** A slow drag closes the sheet once it is pulled down by this share of its height. */
const CLOSE_DISTANCE = 0.3;
/** Pulling the sheet up meets this resistance: it follows the finger less and less. */
const RUBBER_BAND = 0.55;

/** What a sheet with a search leaves free above it, px. */
const SEARCH_GAP = 16;
/** By then iOS has decided where to move the screen for a field that got the focus. */
const FOCUS_MS = 100;
/** The least height of a screen, px, on which a dialog that covers it has a header. */
const MIN_HEADER_SCREEN = 240;
const FITTED_STYLES = [
  'top',
  'bottom',
  'height',
  'max-height',
  'margin',
  'max-width',
  'border-radius'
];
/** The one height of a window with a search. */
const SEARCH_WINDOW_HEIGHT = '30rem';

/** Tailwind's `sm`: from here up the dialog is a window, not a sheet. */
const WINDOW_QUERY = '(min-width: 40rem)';

interface Drag {
  pointerId: number;
  startY: number;
  lastY: number;
  lastTime: number;
  velocity: number;
}

const neverChanges = () => () => {};

function rubberBand(offset: number, height: number): number {
  return (offset * height * RUBBER_BAND) / (height + RUBBER_BAND * Math.abs(offset));
}

/**
 * Calls `done` once the dialog's slide has finished, at once if there is none (reduced motion).
 * Returns a function that cancels the call, for a dialog opened again while it slides away.
 */
function afterTransition(dialog: HTMLDialogElement, done: () => void): () => void {
  const durations = getComputedStyle(dialog).transitionDuration.split(',').map(parseFloat);
  if (!durations.some(duration => duration > 0.01)) {
    done();
    return () => {};
  }
  let finished = false;
  const stop = () => {
    finished = true;
    dialog.removeEventListener('transitionend', onEnd);
    clearTimeout(timer);
  };
  const finish = () => {
    if (finished) return;
    stop();
    done();
  };
  const onEnd = (event: TransitionEvent) => {
    if (event.target === dialog && event.propertyName === 'translate') finish();
  };
  dialog.addEventListener('transitionend', onEnd);
  // transitionend never comes if the transition is interrupted or skipped.
  const timer = setTimeout(finish, Math.max(...durations) * 1000 + 100);
  return stop;
}

/** The backdrop belongs to the dialog, and so does the empty space under short content. */
function isOnBackdrop({ target, currentTarget, clientX, clientY }: MouseEvent): boolean {
  if (target !== currentTarget) return false;
  const { left, right, top, bottom } = currentTarget.getBoundingClientRect();
  return !(clientX > left && clientX < right && clientY > top && clientY < bottom);
}

/** Whether the finger has something to scroll there: a long text in a field, the dialog or a part of it. */
function hasScroll(target: EventTarget | null, dialog: HTMLDialogElement): boolean {
  if (target instanceof HTMLInputElement && target.scrollWidth > target.clientWidth) return true;
  let element = target instanceof Element ? target : null;
  while (element && dialog.contains(element)) {
    if (
      element.scrollHeight > element.clientHeight &&
      getComputedStyle(element).overflowY === 'auto'
    )
      return true;
    element = element.parentElement;
  }
  return false;
}

/**
 * Keeps the sheet inside the part of the screen above the keyboard. CSS can't: the keyboard covers
 * the page without making it smaller. Returns a function that stops it.
 */
function fitAboveKeyboard(dialog: HTMLDialogElement, isFullScreen: boolean): () => void {
  const screen = window.visualViewport;
  if (!screen) return () => {};
  const media = window.matchMedia(isFullScreen ? FULL_SCREEN_QUERY : WINDOW_QUERY);
  const gap = isFullScreen ? 0 : SEARCH_GAP;
  const fit = () => {
    // Zoomed in by the person: then the page is moved around, and the sheet with it.
    if (screen.scale > 1.01) return;
    const { style } = dialog;
    const isSheet = media.matches === isFullScreen;
    if (isFullScreen) {
      dialog.toggleAttribute('data-full-screen', isSheet);
      // A phone on its side is wide enough for the look of a window.
      style.margin = isSheet ? '0' : '';
      style.maxWidth = isSheet ? 'none' : '';
      style.borderRadius = isSheet ? '0' : '';
      // A phone on its side with the keyboard open: the header would leave nothing of the content.
      const header = dialog.querySelector<HTMLElement>('[data-header]');
      if (header) header.style.display = isSheet && screen.height < MIN_HEADER_SCREEN ? 'none' : '';
    }
    style.top = isSheet ? `${screen.offsetTop + gap}px` : '';
    style.bottom = isSheet ? 'auto' : '';
    style.height = isSheet ? `${screen.height - gap}px` : isFullScreen ? '' : SEARCH_WINDOW_HEIGHT;
    style.maxHeight = isSheet ? 'none' : '';
  };
  // With the keyboard open, iOS moves the page behind when the finger has nothing else to scroll.
  const holdPage = (event: TouchEvent) => {
    const canScroll = event.target !== dialog && hasScroll(event.target, dialog);
    const isZoomed = screen.scale > 1.01;
    if (!canScroll && !isZoomed && event.cancelable && event.touches.length === 1)
      event.preventDefault();
  };
  // iOS moves the whole screen, the header with it, to center the field that gets the focus above the
  // keyboard. The sheet makes room by itself, so for that moment the field pretends to be at the top.
  // Not on a touch event: a finger may land next to the field that Safari then picks.
  const holdScreen = ({ target }: Event) => {
    if (!(target instanceof HTMLInputElement) || target.type !== 'text') return;
    if (target === document.activeElement || !dialog.hasAttribute('data-full-screen')) return;
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    target.style.opacity = '0';
    target.style.translate = `0px ${-target.getBoundingClientRect().top}px`;
    setTimeout(() => {
      target.style.removeProperty('opacity');
      target.style.removeProperty('translate');
    }, FOCUS_MS);
  };
  fit();
  dialog.addEventListener('touchmove', holdPage, { passive: false });
  dialog.addEventListener('mousedown', holdScreen);
  window.addEventListener('scroll', fit);
  screen.addEventListener('resize', fit);
  screen.addEventListener('scroll', fit);
  return () => {
    dialog.removeEventListener('touchmove', holdPage);
    dialog.removeEventListener('mousedown', holdScreen);
    window.removeEventListener('scroll', fit);
    screen.removeEventListener('resize', fit);
    screen.removeEventListener('scroll', fit);
    dialog.removeAttribute('data-full-screen');
    for (const name of FITTED_STYLES) dialog.style.removeProperty(name);
  };
}

/**
 * A modal: a sheet at the bottom of a phone, which can be pulled down to close it, and a centered
 * window from `sm` up. The native <dialog> traps and returns focus and handles Escape, so there's
 * no library that would add <style> tags, which our CSP blocks.
 */
export function Dialog({
  open,
  onClose,
  title,
  closeLabel,
  closeIcon,
  dismissible = true,
  hasSearch = false,
  hasOwnScroll = false,
  isFullScreenOnPhone = false,
  headerActions,
  children
}: DialogProps): ReactElement {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const dragRef = useRef<Drag | null>(null);
  // A click that ends on the backdrop counts only if it also started there: not a text selection
  // dragged out of the content.
  const pressedBackdropRef = useRef(false);
  const cancelCloseRef = useRef<() => void>(() => {});
  const titleId = useId();
  // False on the server (the admin app), which has no body to portal into, and in the browser's first
  // render of that page, which has to match. In an app without server rendering it's true at once.
  const canPortal = useSyncExternalStore(
    neverChanges,
    () => true,
    () => false
  );
  // The content stays while the sheet slides away, after `open` has turned false.
  const [wasShown, setWasShown] = useState(open);
  if (open && !wasShown) setWasShown(true);
  const isShown = open || wasShown;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      cancelCloseRef.current();
      if (!dialog.open) {
        // Starts off screen and slides in: Safari doesn't animate @starting-style on a <dialog>.
        dialog.dataset.offscreen = '';
        dialog.showModal();
        // The title, not the first button: a sheet opened by touch shows no focus outline on
        // "Done", and a screen reader starts from the title.
        titleRef.current?.focus();
        // Applies the off-screen position before it is removed, so the move is animated.
        dialog.getBoundingClientRect();
      }
      delete dialog.dataset.offscreen;
      return;
    }
    if (!dialog.open) return;
    // A sheet let go mid-drag slides away from where the finger left it.
    dialog.style.translate = '';
    dialog.dataset.offscreen = '';
    cancelCloseRef.current = afterTransition(dialog, () => {
      dialog.close();
      delete dialog.dataset.offscreen;
      setWasShown(false);
    });
  }, [open, canPortal]);

  // Before it is shown, and until it has slid away.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !isShown || !(hasSearch || isFullScreenOnPhone)) return undefined;
    return fitAboveKeyboard(dialog, isFullScreenOnPhone);
  }, [hasSearch, isFullScreenOnPhone, isShown, canPortal]);

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    // A cancelled file picker inside the dialog bubbles the same event.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    // A non-dismissible dialog needs an explicit choice: Escape must not trigger onClose, which here
    // could be a destructive action (declining a chat request).
    if (dismissible) onClose();
  };

  // Browsers may close the dialog without asking, for example on a second Escape.
  const handleClose = () => {
    setWasShown(false);
    if (open) onClose();
  };

  const handleBackdropPress = (event: PointerEvent<HTMLDialogElement>) => {
    pressedBackdropRef.current = isOnBackdrop(event);
  };
  const handleClick = (event: MouseEvent<HTMLDialogElement>) => {
    const pressedBackdrop = pressedBackdropRef.current;
    pressedBackdropRef.current = false;
    if (dismissible && pressedBackdrop && isOnBackdrop(event)) onClose();
  };

  // Dragging the top of the sheet: it follows the finger 1:1, without the CSS transition.
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const dialog = ref.current;
    // Only touch and pen: a mouse uses the button, and from `sm` up it's a window, not a sheet.
    if (!dialog || !dismissible || event.pointerType === 'mouse' || 'offscreen' in dialog.dataset)
      return;
    if (window.matchMedia(WINDOW_QUERY).matches) return;
    if (event.target instanceof Element && event.target.closest('button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: event.timeStamp,
      velocity: 0
    };
    dialog.dataset.dragging = '';
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const dialog = ref.current;
    if (!drag || !dialog || event.pointerId !== drag.pointerId) return;
    const elapsed = event.timeStamp - drag.lastTime;
    if (elapsed > 0) drag.velocity = (event.clientY - drag.lastY) / elapsed;
    drag.lastY = event.clientY;
    drag.lastTime = event.timeStamp;
    const offset = event.clientY - drag.startY;
    const y = offset >= 0 ? offset : rubberBand(offset, dialog.offsetHeight);
    dialog.style.translate = `0 ${y}px`;
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const dialog = ref.current;
    if (!drag || !dialog || event.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    delete dialog.dataset.dragging;
    const offset = event.clientY - drag.startY;
    const velocity = event.timeStamp - drag.lastTime > FLICK_MAX_PAUSE_MS ? 0 : drag.velocity;
    const flicked = velocity > FLICK_VELOCITY;
    const pulledFar = offset > dialog.offsetHeight * CLOSE_DISTANCE && velocity >= 0;
    // Closing keeps the dragged position: the slide away starts there (see the effect above).
    if (event.type === 'pointerup' && (flicked || pulledFar)) onClose();
    else dialog.style.translate = '';
  };

  if (!canPortal) return <></>;

  // Next to the app, so it doesn't inherit the colors of the place it was opened from.
  return createPortal(
    // Escape is the keyboard way to do what a click on the backdrop or a drag does.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={handleCancel}
      onClose={handleClose}
      onPointerDown={handleBackdropPress}
      onClick={handleClick}
      className={classNames(
        // The whole height of a phone on its side: 75% would leave no room for the part that scrolls.
        hasOwnScroll ? 'max-h-[min(100dvh,50dvh+13rem)] open:flex' : 'max-h-[75dvh]',
        'fixed inset-x-0 top-auto bottom-0 m-0 w-full max-w-none scroll-pt-28 overflow-y-auto overscroll-contain rounded-t-lg border-0 border-t border-border bg-card p-0 font-sans text-text shadow-popover transition-[translate,opacity] duration-(--sky-duration-slow) backdrop:bg-scrim backdrop:transition-opacity backdrop:duration-(--sky-duration-slow) data-offscreen:translate-y-full data-offscreen:backdrop:opacity-0 data-dragging:transition-none motion-reduce:transition-none sm:inset-0 sm:m-auto sm:h-fit sm:max-w-120 sm:rounded-lg sm:data-offscreen:translate-y-8 sm:data-offscreen:opacity-0',
        isFullScreenOnPhone && 'data-full-screen:backdrop:bg-card'
      )}>
      {isShown && (
        // The safe area is padding of the content, not of the dialog: a tap there isn't on the backdrop.
        <div
          className={classNames(
            hasOwnScroll ? 'flex w-full min-w-0 flex-col' : 'grid grid-cols-1',
            'gap-4 px-6',
            headerActions ? 'pb-3' : 'pb-[calc(--spacing(6)+env(safe-area-inset-bottom))] sm:pb-6'
          )}>
          {/* Stays in place while the content scrolls, so the way out is always in sight. The dialog's
              scroll padding is its largest height, so it never covers a focused field. */}
          <div
            data-header
            className={classNames(
              'sticky top-0 z-10 -mx-6 -mb-2 grid touch-none gap-2 bg-card sm:touch-auto px-6 py-2',
              headerActions ? 'border-b border-border' : 'sm:pt-6'
            )}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}>
            {/* The grabber: a hint that the sheet can be pulled down. Only when it can. */}
            {dismissible && (
              <div
                aria-hidden="true"
                className="mx-auto h-1 w-10 rounded-full bg-border-strong sm:hidden"
              />
            )}
            <div
              className={classNames(
                'flex items-center',
                headerActions ? 'gap-1' : 'justify-between gap-4'
              )}>
              <h2
                ref={titleRef}
                id={titleId}
                tabIndex={-1}
                className={classNames(
                  'font-sans text-lg font-medium outline-none',
                  headerActions ? 'line-clamp-2 min-w-0 flex-1 wrap-anywhere' : 'line-clamp-3'
                )}>
                {title}
              </h2>
              {headerActions}
              {closeLabel &&
                (closeIcon ? (
                  <IconButton label={closeLabel} onClick={onClose}>
                    {closeIcon}
                  </IconButton>
                ) : (
                  <Button variant="text" onClick={onClose}>
                    {closeLabel}
                  </Button>
                ))}
            </div>
          </div>
          {children}
        </div>
      )}
    </dialog>,
    document.body
  );
}
