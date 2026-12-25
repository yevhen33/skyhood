import { useEffect, useRef, useState, type FormEvent, type ReactElement } from 'react';
import { Button, classNames } from '@skyhood/ui';
import { useT } from '../../i18n';
import { MAX_MESSAGE_LENGTH } from '../../lib/chatChannel';
import { useChatStore } from '../../store/chatStore';

/** The friend's "typing" fades after this long with nothing more from them. */
const TYPING_HIDE_MS = 4000;
/** At most one "typing" hint is sent to the friend this often while the user writes. */
const TYPING_SEND_EVERY_MS = 1500;

interface ChatWindowProps {
  friendName: string;
}

/** The open conversation over the direct channel (#318). Nothing here is stored. */
export function ChatWindow({ friendName }: ChatWindowProps): ReactElement {
  const t = useT().chat.window;
  const messages = useChatStore(state => state.messages);
  const peerTyping = useChatStore(state => state.peerTyping);
  const typingTick = useChatStore(state => state.typingTick);
  const sendMessage = useChatStore(state => state.sendMessage);
  const notifyTyping = useChatStore(state => state.notifyTyping);
  const clearPeerTyping = useChatStore(state => state.clearPeerTyping);

  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLUListElement>(null);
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

  return (
    <div className="grid gap-3">
      <ul
        ref={listRef}
        aria-label={t.log(friendName)}
        className="grid max-h-[50vh] min-h-40 content-start gap-2 overflow-y-auto">
        {messages.length === 0 && <li className="text-sm text-text-secondary">{t.empty}</li>}
        {messages.map(message => (
          <li
            key={message.id}
            className={classNames(
              'max-w-[85%] rounded-lg px-3 py-2 text-sm wrap-anywhere',
              message.mine
                ? 'justify-self-end bg-primary text-on-primary'
                : 'justify-self-start bg-sunken text-text'
            )}>
            {message.text}
          </li>
        ))}
      </ul>
      <p className="h-4 text-xs text-text-secondary" aria-live="polite">
        {peerTyping ? t.typing(friendName) : ''}
      </p>
      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          maxLength={MAX_MESSAGE_LENGTH}
          onChange={event => onChange(event.target.value)}
          aria-label={t.placeholder}
          placeholder={t.placeholder}
          className="min-w-0 flex-1 rounded-md border border-border-strong bg-card px-4 py-3 text-base text-text transition-colors placeholder:text-text-muted enabled:hover:border-text"
        />
        <Button type="submit" disabled={draft.trim() === ''}>
          {t.send}
        </Button>
      </form>
    </div>
  );
}
