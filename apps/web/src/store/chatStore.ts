import { create } from 'zustand';
import { cancelChat, requestChat, respondChat } from '../api/chat';
import { cleanMessage, type ChatChannel } from '../lib/chatChannel';
import { preparePhoto, PhotoRejected, type PhotoError } from '../lib/image';
import type { PeerStatus } from '../lib/peerSession';

/**
 * The state of a chat with a friend (#76). Kept only in memory and never persisted: closing the tab
 * forgets everything, messages included. It tracks the ask and its answer, the direct WebRTC
 * connection, and the text going back and forth over that connection (which never touches a server).
 */

/** How the user's own ask stands. */
export type OutgoingStatus = 'pending' | 'declined' | 'timeout' | 'unavailable' | 'too_many';

export interface Outgoing {
  /** The friend who was asked. */
  to: string;
  status: OutgoingStatus;
}

/** One line in the conversation, kept only while the chat is open: text or a photo. */
export interface ChatMessage {
  id: number;
  /** True for the user's own lines, false for the friend's. */
  mine: boolean;
  /** When it was sent or arrived, for the timestamp shown in the bubble. */
  at: number;
  text?: string;
  /** An object URL for a photo, revoked when the chat closes. */
  photoUrl?: string;
}

let nextMessageId = 0;

/** Frees the object URLs of any photos, so closing a chat leaves nothing behind in memory. */
function revokePhotos(messages: ChatMessage[]): void {
  for (const message of messages) {
    if (message.photoUrl) URL.revokeObjectURL(message.photoUrl);
  }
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
  /** The user accepted an ask while their own to the same friend was waiting: both may have accepted. */
  isCrossed: boolean;
  /** How the direct connection to that friend stands. */
  status: PeerStatus;
  /** A code both people can compare to be sure no one is in the middle (#319). */
  safetyCode: string | null;
  /** The conversation so far, newest last. Emptied when the chat closes. */
  messages: ChatMessage[];
  /** True while the friend is typing; cleared by a message or a short pause. */
  peerTyping: boolean;
  /** Bumped on every typing hint from the friend, so the UI can restart its hide timer. */
  typingTick: number;
  /** Why the last photo could not be sent, or null (#321). */
  photoError: PhotoError | null;
  /** True once the friend has seen the user's latest message (read receipt). */
  peerSeen: boolean;
  /** The chat is collapsed to the corner bubble; the conversation stays connected. */
  minimized: boolean;
  /** The open text channel to the friend, or null before it opens (#318). */
  channel: ChatChannel | null;

  // Driven by the inbox channel (ChatInbox).
  receiveRequest: (from: string) => void;
  receiveResponse: (from: string, accepted: boolean, me: string) => void;
  receiveCancel: (from: string) => void;
  setStatus: (status: PeerStatus) => void;
  setSafetyCode: (code: string | null) => void;

  // The direct text channel (ChatInbox wires it to the connection).
  attachChannel: (channel: ChatChannel) => void;
  sendMessage: (text: string) => void;
  sendPhoto: (file: File) => Promise<void>;
  notifyTyping: () => void;
  receiveMessage: (text: string) => void;
  receivePhoto: (photo: Blob) => void;
  clearPhotoError: () => void;
  markPeerTyping: () => void;
  clearPeerTyping: () => void;
  /** The friend reported seeing the user's messages. */
  markSeen: () => void;
  /** Collapse the chat to the corner bubble, keeping the connection. */
  minimize: () => void;
  /** Bring the chat window back and tell the friend their messages are now seen. */
  restore: () => void;
  /** End the chat: tell the friend, then close it here. */
  endChat: () => void;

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
  isCrossed: false,
  status: 'connecting',
  safetyCode: null,
  messages: [],
  peerTyping: false,
  typingTick: 0,
  photoError: null,
  peerSeen: false,
  minimized: false,
  channel: null,

  receiveRequest: from => {
    // One ask at a time, and never while connected: a busy user leaves the sender to time out.
    const { incoming, connectedWith } = get();
    if (incoming === null && connectedWith === null) set({ incoming: from });
  },
  receiveResponse: (from, accepted, me) => {
    const { outgoing, connectedWith, role, isCrossed } = get();
    // Both asked and both accepted, so both wait for an offer. The ids decide who makes it.
    if (accepted && isCrossed && connectedWith === from && role === 'callee') {
      set({ isCrossed: false, ...(me < from && { role: 'caller' }) });
      return;
    }
    if (outgoing?.to !== from || outgoing.status !== 'pending') return;
    // The user asked, so the user makes the offer: the caller.
    if (accepted)
      set({
        incoming: null,
        outgoing: null,
        connectedWith: from,
        role: 'caller',
        status: 'connecting'
      });
    else set({ outgoing: { to: from, status: 'declined' } });
  },
  receiveCancel: from => {
    if (get().incoming === from) set({ incoming: null });
  },
  setStatus: status => {
    if (get().connectedWith !== null) set({ status });
  },
  setSafetyCode: code => {
    if (get().connectedWith !== null) set({ safetyCode: code });
  },

  attachChannel: channel => set({ channel }),
  sendMessage: text => {
    const clean = cleanMessage(text);
    if (!clean) return;
    const { channel } = get();
    if (!channel) return;
    channel.sendText(clean);
    set(state => ({
      messages: [
        ...state.messages,
        { id: nextMessageId++, mine: true, at: Date.now(), text: clean }
      ],
      // A fresh message hasn't been seen yet.
      peerSeen: false
    }));
  },
  sendPhoto: async file => {
    const { channel } = get();
    if (!channel) return;
    set({ photoError: null });
    try {
      const photo = await preparePhoto(file);
      const isSent = await channel.sendPhoto(photo);
      // The chat may have ended meanwhile, and the next one be with somebody else.
      if (get().channel !== channel) return;
      if (!isSent) {
        set({ photoError: 'failed' });
        return;
      }
      const photoUrl = URL.createObjectURL(photo);
      set(state => ({
        messages: [
          ...state.messages,
          { id: nextMessageId++, mine: true, at: Date.now(), photoUrl }
        ],
        peerSeen: false
      }));
    } catch (error) {
      if (get().channel !== channel) return;
      set({ photoError: error instanceof PhotoRejected ? error.reason : 'failed' });
    }
  },
  notifyTyping: () => get().channel?.sendTyping(),
  receiveMessage: text => {
    const clean = cleanMessage(text);
    if (!clean) return;
    set(state => ({
      messages: [
        ...state.messages,
        { id: nextMessageId++, mine: false, at: Date.now(), text: clean }
      ],
      peerTyping: false
    }));
    // Seen only when the window is actually open, not while minimized to the corner.
    if (!get().minimized) get().channel?.sendSeen();
  },
  receivePhoto: photo => {
    const photoUrl = URL.createObjectURL(photo);
    set(state => ({
      messages: [...state.messages, { id: nextMessageId++, mine: false, at: Date.now(), photoUrl }],
      peerTyping: false
    }));
    if (!get().minimized) get().channel?.sendSeen();
  },
  clearPhotoError: () => set({ photoError: null }),
  markPeerTyping: () => set(state => ({ peerTyping: true, typingTick: state.typingTick + 1 })),
  clearPeerTyping: () => set({ peerTyping: false }),
  markSeen: () => {
    if (get().connectedWith !== null) set({ peerSeen: true });
  },
  minimize: () => {
    if (get().connectedWith !== null) set({ minimized: true });
  },
  restore: () => {
    if (get().connectedWith === null) return;
    set({ minimized: false });
    // The messages that arrived while minimized are seen now.
    get().channel?.sendSeen();
  },
  endChat: () => {
    get().channel?.end();
    get().closeConnected();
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
    const { incoming: from, outgoing } = get();
    if (from === null) return;
    const asked = outgoing?.status === 'pending' ? outgoing.to : null;
    // The user accepted someone else's ask, so the user answers the offer: the callee.
    if (accept) {
      set({
        incoming: null,
        outgoing: null,
        connectedWith: from,
        role: 'callee',
        isCrossed: asked === from,
        status: 'connecting'
      });
      if (asked !== null && asked !== from) {
        void cancelChat(asked).catch(() => {
          // Their prompt times out on its own.
        });
      }
    } else set({ incoming: null });
    // Without the answer the friend never connects. After a refusal they just time out.
    const isHeard = await respondChat(from, accept).then(
      outcome => outcome === 'sent',
      () => false
    );
    if (accept && !isHeard && get().connectedWith === from) set({ status: 'failed' });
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
  closeConnected: () => {
    get().channel?.close();
    revokePhotos(get().messages);
    set({
      connectedWith: null,
      role: null,
      isCrossed: false,
      status: 'connecting',
      safetyCode: null,
      messages: [],
      peerTyping: false,
      photoError: null,
      peerSeen: false,
      minimized: false,
      channel: null
    });
  },
  reset: () => {
    get().channel?.close();
    revokePhotos(get().messages);
    set({
      incoming: null,
      outgoing: null,
      connectedWith: null,
      role: null,
      isCrossed: false,
      status: 'connecting',
      safetyCode: null,
      messages: [],
      peerTyping: false,
      photoError: null,
      peerSeen: false,
      minimized: false,
      channel: null
    });
  }
}));
