import { create } from 'zustand';
import { cancelChat, requestChat, respondChat } from '../api/chat';
import type { PeerStatus } from '../lib/peerSession';

/**
 * The state of asking a friend for a chat (#316, part of #76). Kept only in memory and never
 * persisted: closing the tab forgets everything. Messages themselves will travel peer-to-peer over
 * WebRTC in a later slice (#317); this store only tracks the ask, the answer and the cancel.
 */

/** How the user's own ask stands. */
export type OutgoingStatus = 'pending' | 'declined' | 'timeout' | 'unavailable' | 'too_many';

export interface Outgoing {
  /** The friend who was asked. */
  to: string;
  status: OutgoingStatus;
}

interface ChatState {
  /** A friend asking the user to chat, waiting for an answer. One at a time. */
  incoming: string | null;
  /** The user's own ask to a friend, and how it stands. */
  outgoing: Outgoing | null;
  /** The friend the user is in a chat with, once an ask is accepted. */
  connectedWith: string | null;
  /** Who makes the WebRTC offer: the caller asked, the callee accepted (#317). */
  role: 'caller' | 'callee' | null;
  /** How the direct connection to that friend stands. */
  status: PeerStatus;

  // Driven by the inbox channel (ChatInbox).
  receiveRequest: (from: string) => void;
  receiveResponse: (from: string, accepted: boolean) => void;
  receiveCancel: (from: string) => void;
  setStatus: (status: PeerStatus) => void;

  /** Ask a friend. Ignored while another ask is already waiting. */
  ask: (friend: string) => Promise<void>;
  /** Answer the waiting ask. */
  answer: (accept: boolean) => Promise<void>;
  /** Withdraw the user's own waiting ask. */
  withdraw: () => Promise<void>;
  /** The waiting ask ran out of time: tell the friend and show the user it timed out. */
  expireOutgoing: () => void;
  clearOutgoing: () => void;
  clearIncoming: () => void;
  closeConnected: () => void;
  /** Sign-out or leaving the experiment clears everything. */
  reset: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  incoming: null,
  outgoing: null,
  connectedWith: null,
  role: null,
  status: 'connecting',

  receiveRequest: from => {
    // One ask at a time, and never while connected: a busy user leaves the sender to time out.
    const { incoming, connectedWith } = get();
    if (incoming === null && connectedWith === null) set({ incoming: from });
  },
  receiveResponse: (from, accepted) => {
    const { outgoing } = get();
    if (outgoing?.to !== from || outgoing.status !== 'pending') return;
    // The user asked, so the user makes the offer: the caller.
    if (accepted)
      set({ outgoing: null, connectedWith: from, role: 'caller', status: 'connecting' });
    else set({ outgoing: { to: from, status: 'declined' } });
  },
  receiveCancel: from => {
    if (get().incoming === from) set({ incoming: null });
  },
  setStatus: status => {
    if (get().connectedWith !== null) set({ status });
  },

  ask: async friend => {
    const state = get();
    if (state.outgoing?.status === 'pending' || state.connectedWith !== null) return;
    set({ outgoing: { to: friend, status: 'pending' } });
    // A later answer may already have resolved this ask; don't overwrite it.
    const stillWaiting = (): boolean => {
      const outgoing = get().outgoing;
      return outgoing?.to === friend && outgoing.status === 'pending';
    };
    try {
      const outcome = await requestChat(friend);
      if (stillWaiting() && outcome === 'unavailable') {
        set({ outgoing: { to: friend, status: 'unavailable' } });
      }
    } catch (error) {
      if (!stillWaiting()) return;
      const tooMany =
        typeof error === 'object' && error !== null && 'status' in error && error.status === 429;
      set({ outgoing: { to: friend, status: tooMany ? 'too_many' : 'unavailable' } });
    }
  },
  answer: async accept => {
    const from = get().incoming;
    if (from === null) return;
    // The user accepted someone else's ask, so the user answers the offer: the callee.
    if (accept) set({ incoming: null, connectedWith: from, role: 'callee', status: 'connecting' });
    else set({ incoming: null });
    try {
      await respondChat(from, accept);
    } catch {
      // The friend simply doesn't hear back and times out; nothing to show the user.
    }
  },
  withdraw: async () => {
    const to = get().outgoing?.to;
    set({ outgoing: null });
    if (to) {
      try {
        await cancelChat(to);
      } catch {
        // The friend's prompt times out on its own.
      }
    }
  },
  expireOutgoing: () => {
    const { outgoing } = get();
    if (outgoing?.status !== 'pending') return;
    set({ outgoing: { to: outgoing.to, status: 'timeout' } });
    void cancelChat(outgoing.to).catch(() => {
      // The friend's prompt times out on its own.
    });
  },
  clearOutgoing: () => set({ outgoing: null }),
  clearIncoming: () => set({ incoming: null }),
  closeConnected: () => set({ connectedWith: null, role: null, status: 'connecting' }),
  reset: () =>
    set({ incoming: null, outgoing: null, connectedWith: null, role: null, status: 'connecting' })
}));
