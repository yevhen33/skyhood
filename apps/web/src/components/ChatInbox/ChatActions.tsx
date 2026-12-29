import { useState, type ReactElement } from 'react';
import { Button, Popover } from '@skyhood/ui';
import { hasRelay } from '../../api/iceServers';
import { usePageT } from '../../i18n/pages';
import { SAFETY_EMOJI, type SafetyCode } from '../../lib/safetyCode';
import { useChatPrefsStore } from '../../store/chatPrefsStore';
import { Icon } from '../Icon/Icon';
import { RelaySwitch } from './RelaySwitch';

interface ChatActionsProps {
  /** A code both people can compare to be sure no one is in the middle, or null. */
  safetyCode: SafetyCode | null;
  /**
   * Given in the header of the chat on a phone. A long name is cut off there, so it's repeated with the
   * code, and the panel opens under the header: there's no room under the button itself.
   */
  friendName?: string;
  onEnd: () => void;
}

/** The safety code and the end of the chat. */
export function ChatActions({ safetyCode, friendName, onEnd }: ChatActionsProps): ReactElement {
  const t = usePageT().chat;
  // Once: turning it off must not take the switch away.
  const [canHideAddress] = useState(() => hasRelay() || useChatPrefsStore.getState().relayOnly);
  return (
    <>
      {safetyCode ? (
        <Popover
          variant="icon"
          label={t.safety.label}
          trigger={<Icon name="shield" />}
          isUnderBar={friendName !== undefined}
          align={friendName === undefined ? 'start' : 'end'}>
          <div className="max-h-[calc(20dvh+5.5rem)] w-64 overflow-y-auto p-2 text-xs text-text-secondary">
            {friendName && <p className="mb-2 text-sm wrap-anywhere text-text">{friendName}</p>}
            <p className="text-sm font-medium text-text">{t.safety.label}</p>
            {/* Above the hint: on a low screen the panel scrolls, and half a code must not look like all. */}
            <ol className="mt-2 flex gap-4">
              {safetyCode.map((picture, place) => (
                // The same picture may come twice, and the places never change.
                <li key={place}>
                  <span aria-hidden="true" className="text-2xl">
                    {SAFETY_EMOJI[picture]}
                  </span>
                  <span className="sr-only">{t.safety.pictures[picture]}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2">{t.safety.hint}</p>
            {canHideAddress && <RelaySwitch />}
          </div>
        </Popover>
      ) : (
        <span />
      )}
      <Button variant="text" onClick={onEnd}>
        {t.window.end}
      </Button>
    </>
  );
}
