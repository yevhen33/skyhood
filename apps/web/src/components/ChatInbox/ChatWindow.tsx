import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactElement
} from 'react';
import { Button, classNames, FOCUS_RING, Popover, Switch, usePopoverClose } from '@skyhood/ui';
import { useT } from '../../i18n';
import { MAX_MESSAGE_LENGTH } from '../../lib/chatChannel';
import { ALLOWED_PHOTO_TYPES } from '../../lib/image';
import { useChatStore } from '../../store/chatStore';
import { useChatPrefsStore } from '../../store/chatPrefsStore';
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

/** The open conversation over the direct channel (#318, #319). Nothing here is stored. */
export function ChatWindow({
  friendName,
  safetyCode,
  reconnecting,
  onReport,
  onBlock
}: ChatWindowProps): ReactElement {
  const t = useT().chat;
  const messages = useChatStore(state => state.messages);
  const peerTyping = useChatStore(state => state.peerTyping);
  const typingTick = useChatStore(state => state.typingTick);
  const sendMessage = useChatStore(state => state.sendMessage);
  const sendPhoto = useChatStore(state => state.sendPhoto);
  const notifyTyping = useChatStore(state => state.notifyTyping);
  const clearPeerTyping = useChatStore(state => state.clearPeerTyping);
  const photoError = useChatStore(state => state.photoError);
  const relayOnly = useChatPrefsStore(state => state.relayOnly);
  const setRelayOnly = useChatPrefsStore(state => state.setRelayOnly);

  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLUListElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastTypingSent = useRef(0);

  // Keep the newest line in view.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, peerTyping]);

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
    // Allow choosing the same file again.
    event.target.value = '';
  };

  return (
    <div className="grid gap-3">
      <div className="flex items-start justify-between gap-2">
        {safetyCode ? (
          <details className="min-w-0 text-xs text-text-secondary">
            <summary className="cursor-pointer">{t.safety.label}</summary>
            <p className="mt-1">{t.safety.hint}</p>
            <p className="mt-1 font-mono text-sm text-text">{safetyCode}</p>
            <label className="mt-3 flex items-center gap-2">
              <Switch checked={relayOnly} onChange={event => setRelayOnly(event.target.checked)} />
              <span>
                {t.relay.label}
                <span className="block text-text-muted">{t.relay.hint}</span>
              </span>
            </label>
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
        className="grid max-h-[50vh] min-h-40 content-start gap-2 overflow-y-auto">
        {messages.length === 0 && <li className="text-sm text-text-secondary">{t.window.empty}</li>}
        {messages.map(message => (
          <li
            key={message.id}
            className={classNames(
              'max-w-[85%] overflow-hidden rounded-lg text-sm wrap-anywhere',
              message.photoUrl ? '' : 'px-3 py-2',
              message.mine
                ? 'justify-self-end bg-primary text-on-primary'
                : 'justify-self-start bg-sunken text-text'
            )}>
            {message.photoUrl ? (
              <img src={message.photoUrl} alt={t.window.photo} className="block max-h-64 w-auto" />
            ) : (
              message.text
            )}
          </li>
        ))}
      </ul>
      <p className="h-4 text-xs text-text-secondary" aria-live="polite">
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
        <Button
          type="button"
          variant="secondary"
          disabled={reconnecting}
          aria-label={t.photo.attach}
          onClick={() => fileRef.current?.click()}>
          <Icon name="add" />
        </Button>
        <input
          type="text"
          value={draft}
          maxLength={MAX_MESSAGE_LENGTH}
          disabled={reconnecting}
          onChange={event => onChange(event.target.value)}
          aria-label={t.window.placeholder}
          placeholder={t.window.placeholder}
          className="min-w-0 flex-1 rounded-md border border-border-strong bg-card px-4 py-3 text-base text-text transition-colors placeholder:text-text-muted enabled:hover:border-text disabled:opacity-40"
        />
        <Button type="submit" disabled={reconnecting || draft.trim() === ''}>
          {t.window.send}
        </Button>
      </form>
    </div>
  );
}
