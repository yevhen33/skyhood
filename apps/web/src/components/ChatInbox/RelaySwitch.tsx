import type { ReactElement } from 'react';
import { Switch } from '@skyhood/ui';
import { usePageT } from '../../i18n/pages';
import { useChatPrefsStore } from '../../store/chatPrefsStore';

/** "Hide my IP address": the next chats connect only through a relay (#320). */
export function RelaySwitch(): ReactElement {
  const t = usePageT().chat.relay;
  const relayOnly = useChatPrefsStore(state => state.relayOnly);
  const setRelayOnly = useChatPrefsStore(state => state.setRelayOnly);
  return (
    <label className="mt-3 flex items-center gap-2 text-xs text-text-secondary">
      <Switch checked={relayOnly} onChange={event => setRelayOnly(event.target.checked)} />
      <span>
        {t.label}
        <span className="block text-text-muted">{t.hint}</span>
      </span>
    </label>
  );
}
