import { useEffect, useState, type ReactElement } from 'react';
import { Button } from '@skyhood/ui';
import { hasRelay, loadIceServers } from '../../api/iceServers';
import { usePageT } from '../../i18n/pages';
import { useChatPrefsStore } from '../../store/chatPrefsStore';
import { RelaySwitch } from './RelaySwitch';

interface ChatRequestProps {
  onAnswer: (accept: boolean) => void;
}

/** A friend's ask. The last moment to hide the address: accepting connects the two directly. */
export function ChatRequest({ onAnswer }: ChatRequestProps): ReactElement {
  const t = usePageT().chat.request;
  const isRelayOnly = useChatPrefsStore(state => state.relayOnly);
  // As the ask came: turning it off must not take the switch away.
  const [wasRelayOnly] = useState(isRelayOnly);
  const [canRelay, setCanRelay] = useState(hasRelay);
  // Again, in case the request at the start of the page has failed or is still on its way.
  useEffect(() => {
    let isGone = false;
    void loadIceServers().then(() => {
      // Never back: the person may have just turned the switch on.
      if (!isGone && hasRelay()) setCanRelay(true);
    });
    return () => {
      isGone = true;
    };
  }, []);
  return (
    <>
      <p className="text-text-secondary">
        {t.text} {!isRelayOnly && t.address}
      </p>
      {(canRelay || wasRelayOnly) && <RelaySwitch />}
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={() => onAnswer(false)}>
          {t.decline}
        </Button>
        <Button className="flex-1" onClick={() => onAnswer(true)}>
          {t.accept}
        </Button>
      </div>
    </>
  );
}
