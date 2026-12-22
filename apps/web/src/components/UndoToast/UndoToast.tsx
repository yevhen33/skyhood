import { useEffect, useState, type FocusEvent, type ReactElement } from 'react';
import { Button } from '@skyhood/ui';
import { useLanguage, useT } from '../../i18n';
import { usePlacesStore } from '../../store/placesStore';
import { ToastArea } from '../ToastArea/ToastArea';

const VISIBLE_MS = 10_000;

/** Offers to put a removed favorite back. Always mounted, so that the message is announced. */
export default function UndoToast(): ReactElement {
  const t = useT();
  const language = useLanguage();
  const lastRemoved = usePlacesStore(state => state.lastRemoved);
  const undoRemove = usePlacesStore(state => state.undoRemove);
  const dismissRemoved = usePlacesStore(state => state.dismissRemoved);

  // Waits while it's pointed at or focused (WCAG 2.2.1), then gives the full time again.
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const isHeld = isHovered || isFocused;

  // The content goes away under the pointer and the focus without telling: the next one starts anew.
  const [shown, setShown] = useState(lastRemoved);
  if (shown !== lastRemoved) {
    setShown(lastRemoved);
    if (!lastRemoved) {
      setIsHovered(false);
      setIsFocused(false);
    }
  }

  useEffect(() => {
    if (!lastRemoved || isHeld) return;
    const timer = setTimeout(dismissRemoved, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [lastRemoved, dismissRemoved, isHeld]);

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setIsFocused(false);
  };

  return (
    <ToastArea>
      <div role="status">
        {lastRemoved && (
          <div
            onPointerEnter={() => setIsHovered(true)}
            onPointerLeave={() => setIsHovered(false)}
            onFocus={() => setIsFocused(true)}
            onBlur={handleBlur}
            className="pointer-events-auto mt-2 flex items-center gap-2 rounded-lg border border-border bg-card py-1 pr-2 pl-6 text-sm text-text shadow-popover transition motion-reduce:transition-none starting:translate-y-2 starting:opacity-0">
            <p>
              {t.places.removed((lastRemoved.place.names?.[language] ?? lastRemoved.place).name)}
            </p>
            <Button variant="text" onClick={undoRemove}>
              {t.places.undo}
            </Button>
          </div>
        )}
      </div>
    </ToastArea>
  );
}
