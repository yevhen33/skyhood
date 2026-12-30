import {
  useEffect,
  useMemo,
  useRef,
  type ChangeEvent,
  type FormEvent,
  type ReactElement,
  type ReactNode
} from 'react';
import { classNames, FOCUS_RING, IconButton } from '@skyhood/ui';
import { useLanguage } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { MAX_MESSAGE_LENGTH } from '../../lib/chatChannel';
import { ALLOWED_PHOTO_TYPES } from '../../lib/image';
import { useChatStore } from '../../store/chatStore';
import { Icon } from '../Icon/Icon';

/** The friend's "typing" fades after this long with nothing more from them. */
const TYPING_HIDE_MS = 4000;
/** At most one "typing" hint is sent to the friend this often while the user writes. */
const TYPING_SEND_EVERY_MS = 1500;

interface ChatWindowProps {
  friendName: string;
  /** Above the messages, when the header of the chat doesn't have them. */
  actions?: ReactNode;
  /** The connection dropped and is trying to come back; sending is paused. */
  reconnecting: boolean;
}

/** The open conversation over the direct channel (#318–#321). Nothing here is stored. */
export function ChatWindow({ friendName, actions, reconnecting }: ChatWindowProps): ReactElement {
  const t = usePageT().chat;
  const language = useLanguage();
  const messages = useChatStore(state => state.messages);
  const peerTyping = useChatStore(state => state.peerTyping);
  const typingTick = useChatStore(state => state.typingTick);
  const seenUpTo = useChatStore(state => state.seenUpTo);
  const sendMessage = useChatStore(state => state.sendMessage);
  const sendPhoto = useChatStore(state => state.sendPhoto);
  const notifyTyping = useChatStore(state => state.notifyTyping);
  const clearPeerTyping = useChatStore(state => state.clearPeerTyping);
  const photoError = useChatStore(state => state.photoError);

  const draft = useChatStore(state => state.draft);
  const setDraft = useChatStore(state => state.setDraft);
  const listRef = useRef<HTMLUListElement>(null);
  const isAtEndRef = useRef(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastTypingSent = useRef(0);

  const formatTime = useMemo(
    () => new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hour12: false }),
    [language]
  );
  // Keep the newest line in view, unless the user has scrolled up to read.
  // Their own message always brings them back to it.
  const lastMessage = messages.at(-1);
  const ownLastId = lastMessage?.mine ? lastMessage.id : undefined;
  const lastIncoming = messages.findLast(message => !message.mine);
  useEffect(() => {
    if (ownLastId !== undefined) isAtEndRef.current = true;
  }, [ownLastId]);
  useEffect(() => {
    const list = listRef.current;
    if (list && isAtEndRef.current) list.scrollTop = list.scrollHeight;
  }, [messages, peerTyping]);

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
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {actions && <div className="-ml-3 flex items-center justify-between gap-2">{actions}</div>}

      {reconnecting && (
        <p role="status" className="rounded-md bg-sunken px-3 py-2 text-sm text-text-secondary">
          {t.connected.reconnecting}
        </p>
      )}

      <ul
        ref={listRef}
        aria-label={t.window.log(friendName)}
        className={classNames(
          'grid flex-1 grid-cols-1 content-start gap-2 overflow-y-auto overscroll-contain',
          // On a phone the keyboard may leave less than that.
          actions ? 'min-h-[20dvh]' : 'min-h-0'
        )}>
        {messages.length === 0 && <li className="text-sm text-text-secondary">{t.window.empty}</li>}
        {messages.map(message => (
          <li
            key={message.id}
            className={classNames('flex', message.mine ? 'justify-end' : 'justify-start')}>
            {/* The corner at the edge is sharper: it shows whose message it is, like a tail. */}
            <div
              className={classNames(
                'relative max-w-[85%] overflow-hidden rounded-lg text-sm wrap-anywhere',
                message.mine
                  ? 'rounded-br-xs bg-primary text-on-primary'
                  : 'rounded-bl-xs bg-sunken text-text'
              )}>
              {/* What the side and the color show. */}
              <span className="sr-only">{message.mine ? t.window.you : friendName}: </span>
              {message.photoUrl ? (
                <img
                  src={message.photoUrl}
                  alt={t.window.photo}
                  className="block max-h-64 max-w-full"
                />
              ) : (
                <p className="px-4 pt-2">{message.text}</p>
              )}
              <p className="flex items-center justify-end gap-1 px-4 pt-1 pb-2 text-xs opacity-70">
                {formatTime.format(message.at)}
                {message.mine && seenUpTo !== null && message.id <= seenUpTo && (
                  <Icon name="checks" size={16} strokeWidth={2} title={t.window.seen} />
                )}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {/* Not the list itself: it would read out the user's own messages, times and "seen" too. */}
      <div className="sr-only" aria-live="polite">
        {lastIncoming && (
          <p key={lastIncoming.id}>
            {friendName}: {lastIncoming.text ?? t.window.photo}
          </p>
        )}
      </div>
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
          // Keeps the focus in the field, so that a phone's keyboard stays open.
          onMouseDown={event => event.preventDefault()}
          className={classNames(
            'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full md:size-10 bg-primary text-on-primary transition-colors not-disabled:hover:bg-primary/88 not-disabled:active:bg-primary/78 disabled:cursor-not-allowed disabled:opacity-40',
            FOCUS_RING
          )}>
          <Icon name="send" size={20} />
        </button>
      </form>
    </div>
  );
}
