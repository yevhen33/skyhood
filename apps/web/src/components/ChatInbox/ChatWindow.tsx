import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactElement
} from 'react';
import { classNames, FOCUS_RING, IconButton, Popover, usePopoverClose } from '@skyhood/ui';
import { useLanguage, useT } from '../../i18n';
import { MAX_MESSAGE_LENGTH } from '../../lib/chatChannel';
import { ALLOWED_PHOTO_TYPES } from '../../lib/image';
import { useChatStore } from '../../store/chatStore';
import { useChatPrefsStore } from '../../store/chatPrefsStore';
import { hasRelay } from '../../api/iceServers';
import { RelaySwitch } from './RelaySwitch';
import { Icon } from '../Icon/Icon';

/** The friend's "typing" fades after this long with nothing more from them. */
const TYPING_HIDE_MS = 4000;
/** At most one "typing" hint is sent to the friend this often while the user writes. */
const TYPING_SEND_EVERY_MS = 1500;

interface ChatWindowProps {
  friendName: string;
  /** A code both people can compare to be sure no one is in the middle, or null. */
  safetyCode: string | null;
  /** The connection dropped and is trying to come back; sending is paused. */
  reconnecting: boolean;
  onReport: () => void;
  onBlock: () => void;
  onEnd: () => void;
}

function MenuAction({
  label,
  danger,
  onSelect
}: {
  label: string;
  danger?: boolean;
  onSelect: () => void;
}): ReactElement {
  const close = usePopoverClose();
  return (
    <button
      type="button"
      onClick={() => {
        close();
        onSelect();
      }}
      className={classNames(
        'flex min-h-11 w-full cursor-pointer items-center rounded-md px-3 text-left text-sm hover:bg-sunken',
        FOCUS_RING,
        danger && 'text-danger'
      )}>
      {label}
    </button>
  );
}

/** The open conversation over the direct channel (#318–#321). Nothing here is stored. */
export function ChatWindow({
  friendName,
  safetyCode,
  reconnecting,
  onReport,
  onBlock,
  onEnd
}: ChatWindowProps): ReactElement {
  const t = useT().chat;
  const language = useLanguage();
  const messages = useChatStore(state => state.messages);
  const peerTyping = useChatStore(state => state.peerTyping);
  const typingTick = useChatStore(state => state.typingTick);
  const peerSeen = useChatStore(state => state.peerSeen);
  const sendMessage = useChatStore(state => state.sendMessage);
  const sendPhoto = useChatStore(state => state.sendPhoto);
  const notifyTyping = useChatStore(state => state.notifyTyping);
  const clearPeerTyping = useChatStore(state => state.clearPeerTyping);
  const photoError = useChatStore(state => state.photoError);
  // Once: turning it off must not take the switch away.
  const [canHideAddress] = useState(() => hasRelay() || useChatPrefsStore.getState().relayOnly);

  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLUListElement>(null);
  const isAtEndRef = useRef(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastTypingSent = useRef(0);

  const formatTime = useMemo(
    () => new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hour12: false }),
    [language]
  );
  // The last of the user's own messages carries the "seen" line.
  const lastMineId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i];
      if (message?.mine) return message.id;
    }
    return null;
  }, [messages]);

  // Keep the newest line in view, with "seen" under it, unless the user has scrolled up to read.
  // Their own message always brings them back to it.
  const lastMessage = messages.at(-1);
  const ownLastId = lastMessage?.mine ? lastMessage.id : undefined;
  useEffect(() => {
    if (ownLastId !== undefined) isAtEndRef.current = true;
  }, [ownLastId]);
  useEffect(() => {
    const list = listRef.current;
    if (list && isAtEndRef.current) list.scrollTop = list.scrollHeight;
  }, [messages, peerTyping, peerSeen]);

  // Also when the list gets shorter, as with a phone's keyboard, or a photo has loaded, unless the
  // user has scrolled up.
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === 'undefined') return;
    let size = '';
    const onScroll = (): void => {
      const { clientWidth, clientHeight, scrollHeight, scrollTop } = list;
      const newSize = [clientWidth, clientHeight, scrollHeight].join();
      // A new size moves the list too, and that isn't the user scrolling up.
      if (scrollHeight - clientHeight - scrollTop < 8) isAtEndRef.current = true;
      else if (newSize === size) isAtEndRef.current = false;
      size = newSize;
    };
    const stayAtEnd = (): void => {
      if (isAtEndRef.current) list.scrollTop = list.scrollHeight;
    };
    const observer = new ResizeObserver(stayAtEnd);
    observer.observe(list);
    list.addEventListener('scroll', onScroll);
    // Loading doesn't bubble, so it's caught on the way down.
    list.addEventListener('load', stayAtEnd, true);
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', onScroll);
      list.removeEventListener('load', stayAtEnd, true);
    };
  }, []);

  // The friend's "typing" hides itself if nothing more arrives.
  useEffect(() => {
    if (!peerTyping) return;
    const timer = setTimeout(clearPeerTyping, TYPING_HIDE_MS);
    return () => clearTimeout(timer);
  }, [peerTyping, typingTick, clearPeerTyping]);

  const onChange = (value: string): void => {
    setDraft(value);
    const now = Date.now();
    if (value && now - lastTypingSent.current > TYPING_SEND_EVERY_MS) {
      lastTypingSent.current = now;
      notifyTyping();
    }
  };

  const onSubmit = (event: FormEvent): void => {
    event.preventDefault();
    sendMessage(draft);
    setDraft('');
  };

  const onPickPhoto = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    if (file) void sendPhoto(file);
    event.target.value = '';
  };

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        {safetyCode ? (
          <details className="min-w-0 text-xs text-text-secondary">
            <summary className="cursor-pointer">{t.safety.label}</summary>
            <p className="mt-1">{t.safety.hint}</p>
            <p className="mt-1 font-mono text-sm text-text">{safetyCode}</p>
            {canHideAddress && <RelaySwitch />}
          </details>
        ) : (
          <span />
        )}
        <Popover
          variant="icon"
          align="end"
          label={t.menu.more(friendName)}
          trigger={<Icon name="more" />}>
          <ul className="grid">
            <li>
              <MenuAction label={t.window.end} onSelect={onEnd} />
            </li>
            <li>
              <MenuAction label={t.menu.report} onSelect={onReport} />
            </li>
            <li>
              <MenuAction label={t.menu.block} danger onSelect={onBlock} />
            </li>
          </ul>
        </Popover>
      </div>

      {reconnecting && (
        <p role="status" className="rounded-md bg-sunken px-3 py-2 text-sm text-text-secondary">
          {t.connected.reconnecting}
        </p>
      )}

      <ul
        ref={listRef}
        aria-label={t.window.log(friendName)}
        className="grid min-h-[20dvh] grid-cols-1 content-start gap-2 overflow-y-auto">
        {messages.length === 0 && <li className="text-sm text-text-secondary">{t.window.empty}</li>}
        {messages.map(message => (
          <li
            key={message.id}
            className={classNames(
              'flex flex-col gap-1',
              message.mine ? 'items-end' : 'items-start'
            )}>
            <div
              className={classNames(
                'max-w-[85%] overflow-hidden rounded-lg text-sm wrap-anywhere',
                message.photoUrl ? '' : 'px-3 py-2',
                message.mine ? 'bg-primary text-on-primary' : 'bg-sunken text-text'
              )}>
              {message.photoUrl ? (
                <>
                  <img
                    src={message.photoUrl}
                    alt={t.window.photo}
                    className="block max-h-64 max-w-full"
                  />
                  <span className="block px-3 py-1 text-right text-xs opacity-70">
                    {formatTime.format(message.at)}
                  </span>
                </>
              ) : (
                <>
                  {message.text}
                  <span className="ml-2 text-xs opacity-70">{formatTime.format(message.at)}</span>
                </>
              )}
            </div>
            {message.id === lastMineId && peerSeen && (
              <span className="text-xs text-text-muted">{t.window.seen}</span>
            )}
          </li>
        ))}
      </ul>

      <p className="h-4 shrink-0 text-xs text-text-secondary" aria-live="polite">
        {peerTyping ? t.window.typing(friendName) : ''}
      </p>
      {photoError && (
        <p role="alert" className="text-xs text-danger">
          {t.photo.errors[photoError]}
        </p>
      )}

      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept={ALLOWED_PHOTO_TYPES.join(',')}
          className="hidden"
          onChange={onPickPhoto}
        />
        <IconButton
          label={t.photo.attach}
          disabled={reconnecting}
          onClick={() => fileRef.current?.click()}>
          <Icon name="attach" size={22} />
        </IconButton>
        <input
          type="text"
          value={draft}
          maxLength={MAX_MESSAGE_LENGTH}
          disabled={reconnecting}
          onChange={event => onChange(event.target.value)}
          aria-label={t.window.placeholder}
          placeholder={t.window.placeholder}
          className="min-w-0 flex-1 rounded-full border border-border-strong bg-card px-4 py-2 text-base text-text transition-colors placeholder:text-text-muted enabled:hover:border-text disabled:opacity-40"
        />
        {/* Not an IconButton: its transparent background would win, and the icon be white on white. */}
        <button
          type="submit"
          aria-label={t.window.send}
          title={t.window.send}
          disabled={reconnecting || draft.trim() === ''}
          className={classNames(
            'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-on-primary transition-colors not-disabled:hover:bg-primary/88 not-disabled:active:bg-primary/78 disabled:cursor-not-allowed disabled:opacity-40',
            FOCUS_RING
          )}>
          <Icon name="send" size={20} />
        </button>
      </form>
    </div>
  );
}
