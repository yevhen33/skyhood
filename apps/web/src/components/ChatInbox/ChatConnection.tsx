import { useState, type ReactElement } from 'react';
import { Button } from '@skyhood/ui';
import { canRelay } from '../../api/iceServers';
import { usePageT } from '../../i18n/pages';
import type { PeerStatus } from '../../lib/peerSession';
import { useChatPrefsStore } from '../../store/chatPrefsStore';
import { RelaySwitch } from './RelaySwitch';

interface ChatConnectionProps {
  status: Exclude<PeerStatus, 'connected' | 'reconnecting'>;
  onClose: () => void;
}

/** A chat that isn't connected: on its way, failed or over. There is always a way out of it. */
export function ChatConnection({ status, onClose }: ChatConnectionProps): ReactElement {
  const t = usePageT().chat;
  // Here too: with the setting on and no relay, no chat ever opens the window that has the switch.
  // As this chat began: turning it off must not take the switch away.
  const [isRelayOnly] = useState(() => useChatPrefsStore.getState().relayOnly);
  const hasFailedHidden = status === 'failed' && isRelayOnly;
  return (
    <>
      <p role="status" className="text-text-secondary">
        {hasFailedHidden && !canRelay() ? t.relay.missing : t.connected[status]}
      </p>
      {hasFailedHidden && <RelaySwitch />}
      <Button variant="secondary" onClick={onClose}>
        {status === 'connecting' ? t.outgoing.cancel : t.connected.close}
      </Button>
    </>
  );
}
