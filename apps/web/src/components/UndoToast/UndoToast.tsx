import { useEffect, useState, type FocusEvent, type ReactElement } from 'react';
import { Button, classNames } from '@skyhood/ui';
import { useLanguage, useT } from '../../i18n';
import { MAX_FAVORITE_PLACES, usePlacesStore } from '../../store/placesStore';
import { ToastArea } from '../ToastArea/ToastArea';

const VISIBLE_MS = 10_000;

/** Offers to put a removed favorite back, or says that the list is full. Always mounted, so that the message is announced. */
export default function UndoToast(): ReactElement {
  const t = useT();
  const language = useLanguage();
  const lastRemoved = usePlacesStore(state => state.lastRemoved);
  const undoRemove = usePlacesStore(state => state.undoRemove);
  const refused = usePlacesStore(state => state.refused);
  const dismissNotice = usePlacesStore(state => state.dismissNotice);
  const notice = lastRemoved ?? refused;

  // Waits while it's pointed at or focused (WCAG 2.2.1), then gives the full time again.
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const isHeld = isHovered || isFocused;

  // The content goes away under the pointer and the focus without telling: the next one starts anew.
  const [shown, setShown] = useState(notice);
  if (shown !== notice) {
    setShown(notice);
    if (!notice) {
      setIsHovered(false);
      setIsFocused(false);
    }
  }

  useEffect(() => {
    if (!notice || isHeld) return;
    const timer = setTimeout(dismissNotice, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [notice, dismissNotice, isHeld]);

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setIsFocused(false);
  };

  return (
    <ToastArea>
      <div role="status">
        {notice && (
          <div
            onPointerEnter={() => setIsHovered(true)}
            onPointerLeave={() => setIsHovered(false)}
            onFocus={() => setIsFocused(true)}
            onBlur={handleBlur}
            className={classNames(
              'pointer-events-auto mt-2 flex items-center gap-2 rounded-lg border border-border bg-card text-sm text-text shadow-popover transition motion-reduce:transition-none starting:translate-y-2 starting:opacity-0',
              lastRemoved ? 'py-1 pr-2 pl-6' : 'px-6 py-3'
            )}>
            <p>
              {lastRemoved
                ? t.places.removed((lastRemoved.place.names?.[language] ?? lastRemoved.place).name)
                : t.places.full(MAX_FAVORITE_PLACES)}
            </p>
            {lastRemoved && (
              <Button variant="text" onClick={undoRemove}>
                {t.places.undo}
              </Button>
            )}
          </div>
        )}
      </div>
    </ToastArea>
  );
}
