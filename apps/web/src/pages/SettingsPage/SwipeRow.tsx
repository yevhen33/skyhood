import {
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode
} from 'react';
import { flushSync } from 'react-dom';
import { IconButton } from '@skyhood/ui';
import { Icon } from '../../components/Icon/Icon';
import { useMediaQuery } from '../../hooks/useMediaQuery';

/** Less than this, px, is a tap or the start of scrolling. */
const DRAG_START = 10;
/** A flick faster than this, px/ms, opens or closes the row wherever it is released. */
const FLICK_VELOCITY = 0.3;
/** A finger that stopped this long before letting go was holding, not flicking. */
const FLICK_MAX_PAUSE_MS = 80;
/** Pulled further than this share of its width, the row is deleted without another tap. */
const DELETE_DISTANCE = 0.5;

interface Drag {
  pointerId: number;
  /** Where the finger would be if the row were closed. */
  originX: number;
  startX: number;
  startY: number;
  lastX: number;
  lastTime: number;
  velocity: number;
  hasStarted: boolean;
}

interface SwipeRowProps {
  deleteText: string;
  /** The same with the name of what is deleted, for screen readers. */
  deleteLabel: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onDelete: () => void;
  /** The row has slid away and can leave the list. */
  onGone: () => void;
  children: ReactNode;
}

/** The nearest row that can take the focus gets it, or else the place around the list. */
function passFocus(row: HTMLLIElement): void {
  if (!row.contains(document.activeElement)) return;
  const rows = [...(row.parentElement?.children ?? [])];
  const index = rows.indexOf(row);
  const target = [...rows.slice(index + 1), ...rows.slice(0, index).toReversed()]
    .map(other => other.querySelector<HTMLElement>('input:enabled'))
    // Inert: on its way out as well.
    .find(input => input && !input.closest('[inert]'));
  (target ?? row.parentElement?.closest<HTMLElement>('[tabindex="-1"]'))?.focus();
}

/**
 * A line of a list that a finger can pull to the left to delete it. Where there is a mouse, it has a
 * button for that instead. A keyboard or a screen reader reaches one of the two.
 */
export function SwipeRow({
  deleteText,
  deleteLabel,
  isOpen,
  onOpenChange,
  onDelete,
  onGone,
  children
}: SwipeRowProps): ReactElement {
  const hasMouse = useMediaQuery('(hover: hover)');
  const itemRef = useRef<HTMLLIElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef<HTMLSpanElement>(null);
  const dragRef = useRef<Drag | null>(null);
  /** The click that ends a drag must do nothing, and one on an open row only closes it. */
  const hasDraggedRef = useRef(false);
  const wasOpenRef = useRef(false);

  const settle = (isNowOpen: boolean) => {
    const row = rowRef.current;
    if (!row || itemRef.current?.inert) return;
    row.style.transition = '';
    row.style.translate = isNowOpen ? `${-(actionRef.current?.offsetWidth ?? 0)}px` : '';
  };
  useLayoutEffect(() => settle(isOpen), [isOpen]);

  const remove = () => {
    const item = itemRef.current;
    const row = rowRef.current;
    if (!item || !row || item.inert) return;
    passFocus(item);
    item.inert = true;
    onDelete();
    row.style.transition = '';
    const { transitionDuration, transitionTimingFunction } = getComputedStyle(row);
    const duration = parseFloat(transitionDuration) * 1000;
    // Reduced motion leaves next to nothing of it.
    const finish = () => {
      // At once, or else the row would be back at its full height for a moment.
      flushSync(() => {
        onOpenChange(false);
        onGone();
      });
      // The list keeps the row if the deletion has failed by now.
      item.inert = false;
      settle(false);
    };
    if (!(duration > 1)) {
      finish();
      return;
    }
    row.style.translate = '-100%';
    const sliding = item.animate([{ height: `${item.offsetHeight}px` }, { height: '0px' }], {
      duration,
      easing: transitionTimingFunction,
      fill: 'forwards'
    });
    sliding.onfinish = () => {
      finish();
      sliding.cancel();
    };
  };

  const handlePointerDown = (event: PointerEvent<HTMLLIElement>) => {
    const { clientX, clientY, pointerId, timeStamp } = event;
    if (!event.isPrimary || event.button !== 0) return;
    hasDraggedRef.current = false;
    wasOpenRef.current = isOpen;
    // Where it is now, maybe on its way: the row can be caught while it moves.
    const { left } = event.currentTarget.getBoundingClientRect();
    const offset = (rowRef.current?.getBoundingClientRect().left ?? left) - left;
    dragRef.current = {
      pointerId,
      originX: clientX - offset,
      startX: clientX,
      startY: clientY,
      lastX: clientX,
      lastTime: timeStamp,
      velocity: 0,
      hasStarted: false
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLLIElement>) => {
    const drag = dragRef.current;
    const row = rowRef.current;
    const { clientX, clientY, pointerId, timeStamp } = event;
    if (!drag || !row || pointerId !== drag.pointerId) return;
    // A mouse let go outside the row, before the row had started to follow it.
    if (event.buttons === 0) {
      dragRef.current = null;
      return;
    }
    if (!drag.hasStarted) {
      const moved = clientX - drag.startX;
      const movedDown = Math.abs(clientY - drag.startY);
      if (Math.abs(moved) < DRAG_START && movedDown < DRAG_START) return;
      if (movedDown > Math.abs(moved)) {
        dragRef.current = null;
        return;
      }
      drag.hasStarted = true;
      // Without a jump by the distance it took to start.
      drag.originX += Math.sign(moved) * DRAG_START;
      hasDraggedRef.current = true;
      event.currentTarget.setPointerCapture(pointerId);
      row.style.transition = 'none';
    }
    const elapsed = timeStamp - drag.lastTime;
    if (elapsed > 0) drag.velocity = (clientX - drag.lastX) / elapsed;
    drag.lastX = clientX;
    drag.lastTime = timeStamp;
    row.style.translate = `${Math.min(0, clientX - drag.originX)}px`;
  };

  const handlePointerEnd = (event: PointerEvent<HTMLLIElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    if (!drag.hasStarted) return;
    const pulled = drag.originX - drag.lastX;
    const velocity = event.timeStamp - drag.lastTime > FLICK_MAX_PAUSE_MS ? 0 : drag.velocity;
    const isDone = event.type === 'pointerup';
    if (isDone && pulled > event.currentTarget.offsetWidth * DELETE_DISTANCE && velocity <= 0) {
      remove();
      return;
    }
    const isFlick = Math.abs(velocity) > FLICK_VELOCITY;
    const isPulled = pulled > (actionRef.current?.offsetWidth ?? 0) / 2;
    const isNowOpen = isDone ? (isFlick ? velocity < 0 : isPulled) : isOpen;
    settle(isNowOpen);
    onOpenChange(isNowOpen);
  };

  const handleClick = (event: MouseEvent) => {
    // 0: from the keyboard, which has nothing to do with the last touch.
    if (event.detail === 0) return;
    const hasDragged = hasDraggedRef.current;
    const isOnRow = event.target instanceof Node && rowRef.current?.contains(event.target);
    hasDraggedRef.current = false;
    if (!hasDragged && !(wasOpenRef.current && isOnRow)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!hasDragged) onOpenChange(false);
  };

  return (
    <li
      ref={itemRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onClickCapture={handleClick}
      className="relative overflow-hidden"
      // Up and down it still scrolls the list.
      style={{ touchAction: 'pan-y', userSelect: 'none', WebkitUserSelect: 'none' }}>
      <button
        type="button"
        aria-label={deleteLabel}
        aria-hidden={hasMouse || undefined}
        tabIndex={hasMouse ? -1 : undefined}
        onClick={remove}
        // It is behind the row, so the row makes way for the keyboard.
        onFocus={() => onOpenChange(true)}
        onBlur={() => onOpenChange(false)}
        className="absolute inset-0 flex cursor-pointer items-center justify-end border-0 bg-danger p-0 text-on-primary">
        <span ref={actionRef} className="px-6 font-medium">
          {deleteText}
        </span>
      </button>
      <div
        ref={rowRef}
        className="relative flex items-center gap-1 bg-card px-6 transition-[translate,opacity] duration-(--sky-duration-slow)">
        <div className="min-w-0 flex-1">{children}</div>
        {hasMouse && (
          <IconButton label={deleteLabel} onClick={remove} className="text-text-secondary">
            <Icon name="close" size={20} />
          </IconButton>
        )}
      </div>
    </li>
  );
}
