import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const CHAT_PREFS_STORAGE_KEY = 'skyhood:chat-prefs';

/**
 * Chat preferences that outlive a single chat (#320, part of #76). This is a setting, not a message,
 * so it may be remembered. "Always relay" routes the connection through a relay server, which hides
 * the user's IP address from the other person (it needs a TURN server to be configured to work).
 */
interface ChatPrefsState {
  relayOnly: boolean;
  setRelayOnly: (relayOnly: boolean) => void;
}

export const useChatPrefsStore = create<ChatPrefsState>()(
  persist(
    set => ({
      relayOnly: false,
      setRelayOnly: relayOnly => set({ relayOnly })
    }),
    { name: CHAT_PREFS_STORAGE_KEY }
  )
);
