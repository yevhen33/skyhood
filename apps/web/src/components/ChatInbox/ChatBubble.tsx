import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useLocation } from 'react-router';
import { FOCUS_RING } from '@skyhood/ui';
import { isForumPath } from '../../config/forumPaths';
import { useMediaQuery, WIDE_QUERY } from '../../hooks/useMediaQuery';
import { usePageT } from '../../i18n/pages';
import { useChatStore } from '../../store/chatStore';
import { Icon } from '../Icon/Icon';
import { focusPage } from './focusPage';

/** How long a message that arrives while minimized shows next to the bubble. */
const PREVIEW_MS = 5000;

/**
 * The minimized chat: a bubble in the corner (#76). A message that arrives while minimized pops up
 * beside it for a moment; tapping the bubble or the popup opens the chat again.
 */
export function ChatBubble({ friendName }: { friendName: string }): ReactElement {
  const t = usePageT().chat;
  const messages = useChatStore(state => state.messages);
  const restore = useChatStore(state => state.restore);
  // The account pages and the forum have their tabs at the bottom there (AccountFrame).
  const { pathname } = useLocation();
  const isAboveTabs = pathname.startsWith('/account') || isForumPath(pathname);
  const isWide = useMediaQuery(WIDE_QUERY);

  const lastIncoming = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i];
      if (message && !message.mine) return message;
    }
    return undefined;
  }, [messages]);

  const [preview, setPreview] = useState<string | null>(null);
  // Don't pop up for messages that were already there when the chat was minimized.
  const shownId = useRef<number | undefined>(lastIncoming?.id);
  const bubbleRef = useRef<HTMLButtonElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!lastIncoming || lastIncoming.id === shownId.current) return;
    shownId.current = lastIncoming.id;
    setPreview(lastIncoming.text ?? t.window.photo);
    const timer = setTimeout(() => setPreview(null), PREVIEW_MS);
    return () => clearTimeout(timer);
  }, [lastIncoming, t.window.photo]);

  // Minimizing moves focus here, so a keyboard user doesn't lose their place. While the window slides
  // away, nothing else can have the focus, and closing it gives the focus back to an earlier button.
  useEffect(() => {
    const takeFocus = (): void => bubbleRef.current?.focus();
    const dialog = document.querySelector('dialog[open]');
    if (!dialog) {
      takeFocus();
      return;
    }
    dialog.addEventListener('close', takeFocus, { once: true });
    return () => dialog.removeEventListener('close', takeFocus);
  }, []);

  // The chat ended while the focus was here, or still in the window that slides away. A layout effect:
  // its cleanup runs before they are gone.
  useLayoutEffect(() => {
    const area = areaRef.current;
    return () => {
      if (useChatStore.getState().connectedWith !== null) return;
      const focused = document.activeElement;
      // At once: a new ask may open its window next, and gives the focus back to where it was.
      if (area?.contains(focused)) focusPage();
      // Once the window is gone: next to an open modal nothing else can have the focus.
      else if (focused?.closest('dialog[open]')) queueMicrotask(focusPage);
    };
  }, []);

  return (
    // A live region, so a message arriving while minimized is announced, not only shown.
    <div
      ref={areaRef}
      aria-live="polite"
      style={
        isAboveTabs && !isWide
          ? { bottom: 'calc(4.5rem + env(safe-area-inset-bottom))' }
          : undefined
      }
      className="fixed right-4 bottom-4 z-30 flex flex-col items-end gap-2">
      {preview && (
        <button
          type="button"
          onClick={restore}
          className="max-w-64 cursor-pointer truncate rounded-lg border border-border bg-card px-3 py-2 text-left text-sm text-text shadow-popover">
          {preview}
        </button>
      )}
      <button
        ref={bubbleRef}
        type="button"
        onClick={restore}
        aria-label={t.bubble.open(friendName)}
        className={`grid size-14 cursor-pointer place-items-center rounded-full bg-primary text-on-primary shadow-popover transition-colors not-disabled:hover:bg-primary/88 not-disabled:active:bg-primary/78 ${FOCUS_RING}`}>
        <Icon name="chat" size={26} />
      </button>
    </div>
  );
}
