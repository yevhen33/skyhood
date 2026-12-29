import type { Person } from '../lib/peopleSchema';
import { create } from 'zustand';
import { cancelChat, requestChat, respondChat } from '../api/chat';
import { cleanMessage, type ChatChannel } from '../lib/chatChannel';
import { preparePhoto, PhotoRejected, type PhotoError } from '../lib/image';
import type { PeerStatus } from '../lib/peerSession';
import type { SafetyCode } from '../lib/safetyCode';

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

/** The user's last answer to an ask, until the server has it. */
let lastResponse: Promise<unknown> = Promise.resolve();

/** An accepted ask counts this long, about as long as the friend waits for the connection. */
const LATE_ACCEPT_MS = 30_000;

/** Who makes the offer when both have accepted: the same answer on both sides. */
const roleOfBoth = (me: string | null, friend: string): 'caller' | 'callee' =>
  me !== null && me < friend ? 'caller' : 'callee';

/** Frees the object URLs of any photos, so closing a chat leaves nothing behind in memory. */
function revokePhotos(messages: ChatMessage[]): void {
  for (const message of messages) {
    if (message.photoUrl) URL.revokeObjectURL(message.photoUrl);
  }
}

interface ChatState {
  /** ChatInbox is running, so that an answer to an ask gets here. Without it nobody can be asked. */
  isReady: boolean;
  /** A friend asking the user to chat, waiting for an answer. One at a time. */
  incoming: string | null;
  /** The user's own ask to a friend, and how it stands. */
  outgoing: Outgoing | null;
  /** The friend the user is in a chat with, once an ask is accepted. */
  connectedWith: string | null;
  /** Who makes the WebRTC offer: the caller asked, the callee accepted (#317). */
  role: 'caller' | 'callee' | null;
  /** The user's own id: when both have accepted, the ids decide who makes the offer. */
  me: string | null;
  /** The last accepted ask that came too late or unexpectedly, in case the user accepts too. */
  lateAccept: { from: string; at: number } | null;
  /** Counts the chats, so that an answer to an earlier one can't touch the next. */
  attempt: number;
  /** How the direct connection to that friend stands. */
  status: PeerStatus;
  /** A code both people can compare to be sure no one is in the middle (#319). */
  safetyCode: SafetyCode | null;
  /** The conversation so far, newest last. Emptied when the chat closes. */
  messages: ChatMessage[];
  /** What the user is writing. Here, because a minimized chat has no window to keep it. */
  draft: string;
  /** Something has come that the friend hasn't been told is seen. */
  hasUnseen: boolean;
  /** True while the friend is typing; cleared by a message or a short pause. */
  peerTyping: boolean;
  /** Bumped on every typing hint from the friend, so the UI can restart its hide timer. */
  typingTick: number;
  /** Why the last photo could not be sent, or null (#321). */
  photoError: PhotoError | null;
  /**
   * The person of the current or last chat. Somebody who removes the user from their friends is on no
   * list any more, and still has to be blockable. In memory only, like the rest.
   */
  lastPartner: Person | null;
  /** The user's last message that the friend has seen; the ones before it are seen too. */
  seenUpTo: number | null;
  /** The chat is collapsed to the corner bubble; the conversation stays connected. */
  minimized: boolean;
  /** The open text channel to the friend, or null before it opens (#318). */
  channel: ChatChannel | null;

  // Driven by the inbox channel (ChatInbox).
  receiveRequest: (from: string) => void;
  receiveResponse: (from: string, accepted: boolean) => void;
  receiveCancel: (from: string) => void;
  setStatus: (status: PeerStatus) => void;
  setSafetyCode: (code: SafetyCode) => void;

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
  setDraft: (draft: string) => void;
  /** Tells the friend that their messages are seen, if the user can really see them now. */
  reportSeen: () => void;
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
  /** Close a chat that isn't connected: no channel tells the friend, so the server does. */
  leaveUnconnected: () => void;
  rememberPartner: (person: Person) => void;
  /** For blocking: ends the chat with this person, and any ask from or to them. */
  endChatWith: (person: string) => void;
  /** Sign-out or leaving the experiment clears everything. */
  reset: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  isReady: false,
  incoming: null,
  outgoing: null,
  connectedWith: null,
  role: null,
  me: null,
  lateAccept: null,
  attempt: 0,
  status: 'connecting',
  safetyCode: null,
  messages: [],
  draft: '',
  hasUnseen: false,
  peerTyping: false,
  typingTick: 0,
  photoError: null,
  lastPartner: null,
  seenUpTo: null,
  minimized: false,
  channel: null,

  receiveRequest: from => {
    // One ask at a time, and never while connected: a busy user leaves the sender to time out.
    const { incoming, connectedWith, status, lateAccept } = get();
    // Whoever asks again isn't waiting in the earlier chat any more.
    if (lateAccept?.from === from) set({ lateAccept: null });
    // The friend tries again after a chat that never came about or is over.
    if (
      connectedWith === from &&
      (status === 'failed' || status === 'closed' || status === 'unverified')
    ) {
      get().closeConnected();
      set({ incoming: from });
      return;
    }
    if (incoming === null && connectedWith === null) set({ incoming: from });
  },
  receiveResponse: (from, accepted) => {
    const { outgoing, connectedWith, role, me, attempt, status } = get();
    if (accepted && connectedWith === from) {
      // Both asked and both accepted, so both wait for an offer. Never in a chat that is on already.
      if (role === 'callee' && status === 'connecting') set({ role: roleOfBoth(me, from) });
      return;
    }
    // "unavailable" can also mean that only the reply was lost: the answer proves that the ask arrived.
    const isAnswer =
      outgoing?.to === from && (outgoing.status === 'pending' || outgoing.status === 'unavailable');
    if (!isAnswer || connectedWith !== null) {
      if (accepted) set({ lateAccept: { from, at: Date.now() } });
      return;
    }
    // The user asked, so the user makes the offer: the caller.
    if (accepted) {
      set({
        incoming: null,
        outgoing: null,
        connectedWith: from,
        role: 'caller',
        lateAccept: null,
        attempt: attempt + 1,
        status: 'connecting'
      });
    } else set({ outgoing: { to: from, status: 'declined' } });
  },
  receiveCancel: from => {
    const { incoming, connectedWith, status, lateAccept } = get();
    if (incoming === from) set({ incoming: null });
    if (lateAccept?.from === from) set({ lateAccept: null });
    // The friend left before the chat was connected. A failure stays: it has something to say.
    if (connectedWith === from && status === 'connecting') {
      get().closeConnected();
    }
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
      ]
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
        messages: [...state.messages, { id: nextMessageId++, mine: true, at: Date.now(), photoUrl }]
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
      hasUnseen: true,
      peerTyping: false
    }));
    get().reportSeen();
  },
  receivePhoto: photo => {
    const photoUrl = URL.createObjectURL(photo);
    set(state => ({
      messages: [...state.messages, { id: nextMessageId++, mine: false, at: Date.now(), photoUrl }],
      hasUnseen: true,
      peerTyping: false
    }));
    get().reportSeen();
  },
  clearPhotoError: () => set({ photoError: null }),
  markPeerTyping: () => set(state => ({ peerTyping: true, typingTick: state.typingTick + 1 })),
  clearPeerTyping: () => set({ peerTyping: false }),
  setDraft: draft => set({ draft }),
  reportSeen: () => {
    const { hasUnseen, minimized, channel } = get();
    // Only for something new: it counts for all the friend has sent, also for what is still on its way.
    if (!hasUnseen || minimized || document.visibilityState !== 'visible') return;
    set({ hasUnseen: false });
    channel?.sendSeen();
  },
  markSeen: () => {
    const { connectedWith, messages } = get();
    const lastOwn = messages.findLast(message => message.mine);
    if (connectedWith !== null && lastOwn) set({ seenUpTo: lastOwn.id });
  },
  minimize: () => {
    if (get().connectedWith !== null) set({ minimized: true });
  },
  restore: () => {
    if (get().connectedWith === null) return;
    set({ minimized: false });
    // The messages that arrived while minimized are seen now.
    get().reportSeen();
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
    const { incoming: from, outgoing, lateAccept, me } = get();
    if (from === null) return;
    const asked = outgoing?.status === 'pending' ? outgoing.to : null;
    // The user accepted someone else's ask, so the user answers the offer: the callee.
    const attempt = get().attempt + 1;
    // The friend has accepted the user's own ask before: then both are waiting for an offer.
    const isAccepted = lateAccept?.from === from && Date.now() - lateAccept.at < LATE_ACCEPT_MS;
    if (accept) {
      set({
        incoming: null,
        outgoing: null,
        connectedWith: from,
        role: isAccepted ? roleOfBoth(me, from) : 'callee',
        lateAccept: null,
        attempt,
        status: 'connecting'
      });
      if (asked !== null && asked !== from) {
        void cancelChat(asked).catch(() => {
          // Their prompt times out on its own.
        });
      }
    } else set({ incoming: null });
    // Without the answer the friend never connects. After a refusal they just time out.
    const response = respondChat(from, accept).then(
      outcome => outcome === 'sent',
      () => false
    );
    lastResponse = response;
    const isHeard = await response;
    const current = get();
    if (accept && !isHeard && current.attempt === attempt && current.status === 'connecting') {
      get().setStatus('failed');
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
  closeConnected: () => {
    get().channel?.close();
    revokePhotos(get().messages);
    set({
      connectedWith: null,
      role: null,
      lateAccept: null,
      status: 'connecting',
      safetyCode: null,
      messages: [],
      draft: '',
      hasUnseen: false,
      peerTyping: false,
      photoError: null,
      seenUpTo: null,
      minimized: false,
      channel: null
    });
  },
  leaveUnconnected: () => {
    const { connectedWith, status } = get();
    if (connectedWith !== null && status !== 'closed') {
      // After the answer, if that is still on its way: a cancellation that overtakes it does nothing.
      void lastResponse
        .then(() => cancelChat(connectedWith))
        .catch(() => {
          // The friend's side gives up on its own.
        });
    }
    get().closeConnected();
  },
  rememberPartner: person => set({ lastPartner: person }),
  endChatWith: person => {
    const { connectedWith, status, outgoing, incoming, lateAccept } = get();
    if (outgoing?.to === person) void get().withdraw();
    if (incoming === person) set({ incoming: null });
    if (lateAccept?.from === person) set({ lateAccept: null });
    if (connectedWith !== person) return;
    // By the status: whoever calls has a channel before it is open, and a goodbye in it gets lost.
    if (status === 'connected' || status === 'reconnecting') get().endChat();
    else get().leaveUnconnected();
  },
  reset: () => {
    get().channel?.close();
    revokePhotos(get().messages);
    set({
      incoming: null,
      outgoing: null,
      connectedWith: null,
      role: null,
      lateAccept: null,
      status: 'connecting',
      safetyCode: null,
      messages: [],
      draft: '',
      hasUnseen: false,
      peerTyping: false,
      photoError: null,
      lastPartner: null,
      seenUpTo: null,
      minimized: false,
      channel: null
    });
  }
}));
