import { useEffect, useRef, useState, type ReactElement } from 'react';
import { Button, Dialog, FULL_SCREEN_QUERY } from '@skyhood/ui';
import { useQuery } from '@tanstack/react-query';
import { signalPeer, watchChatInbox, type PeerSignal } from '../../api/chat';
import { canRelay, loadIceServers } from '../../api/iceServers';
import { loadConnections } from '../../api/people';
import { watchSignedInUser } from '../../api/presence';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { PEOPLE_QUERY_KEY } from '../../hooks/usePeople';
import { usePageActive } from '../../hooks/usePresence';
import { usePageT } from '../../i18n/pages';
import { personName } from '../../lib/peopleSchema';
import { openChatChannel } from '../../lib/chatChannel';
import { peerConnectionSupported, startPeerSession, type PeerSession } from '../../lib/peerSession';
import { useChatStore, type Outgoing } from '../../store/chatStore';
import { useChatPrefsStore } from '../../store/chatPrefsStore';
import { Icon } from '../Icon/Icon';
import { ToastArea } from '../ToastArea/ToastArea';
import { ChatActions } from './ChatActions';
import { ChatBubble } from './ChatBubble';
import { focusPage } from './focusPage';
import { ChatConnection } from './ChatConnection';
import { ChatRequest } from './ChatRequest';
import { ChatWindow } from './ChatWindow';

/** A friend has this long to answer an ask, and an ask this long to be answered, before it's gone. */
const WAIT_MS = 30_000;
/** How long a resolved ask (declined, no answer, unavailable) stays on screen. */
const RESOLVED_MS = 6_000;
/** How long a screen reader can find that a chat has ended: longer, for someone in another tab. */
const ENDED_MS = 60_000;
/** A connection that isn't made by then never will be: the friend has left or can't be reached. */
const CONNECT_MS = 30_000;
/** A dropped connection has this long to come back before the chat ends. */
const RECONNECT_MS = 20_000;

/**
 * Listens for chat asks on the user's own private channel and shows them, and tracks the user's own
 * ask to a friend (#316, part of #76). Loaded by the layout only when signed in. Nothing here is stored: everything lives in memory and is gone when the tab is.
 */
export default function ChatInbox(): ReactElement | null {
  const t = usePageT().chat;
  /** Undefined until the session has been read. */
  const [me, setMe] = useState<string | null>();
  useEffect(() => watchSignedInUser(setMe), []);

  const incoming = useChatStore(state => state.incoming);
  const outgoing = useChatStore(state => state.outgoing);
  const connectedWith = useChatStore(state => state.connectedWith);
  const role = useChatStore(state => state.role);
  const status = useChatStore(state => state.status);
  const safetyCode = useChatStore(state => state.safetyCode);
  const receiveRequest = useChatStore(state => state.receiveRequest);
  const receiveResponse = useChatStore(state => state.receiveResponse);
  const receiveCancel = useChatStore(state => state.receiveCancel);
  const setStatus = useChatStore(state => state.setStatus);
  const setSafetyCode = useChatStore(state => state.setSafetyCode);
  const attachChannel = useChatStore(state => state.attachChannel);
  const receiveMessage = useChatStore(state => state.receiveMessage);
  const receivePhoto = useChatStore(state => state.receivePhoto);
  const markPeerTyping = useChatStore(state => state.markPeerTyping);
  const markSeen = useChatStore(state => state.markSeen);
  const minimized = useChatStore(state => state.minimized);
  const minimize = useChatStore(state => state.minimize);
  const answer = useChatStore(state => state.answer);
  const withdraw = useChatStore(state => state.withdraw);
  const expireOutgoing = useChatStore(state => state.expireOutgoing);
  const clearOutgoing = useChatStore(state => state.clearOutgoing);
  const clearIncoming = useChatStore(state => state.clearIncoming);
  const closeConnected = useChatStore(state => state.closeConnected);
  const leaveUnconnected = useChatStore(state => state.leaveUnconnected);
  const endChat = useChatStore(state => state.endChat);
  const endChatWith = useChatStore(state => state.endChatWith);
  const rememberPartner = useChatStore(state => state.rememberPartner);
  const reset = useChatStore(state => state.reset);
  const reportSeen = useChatStore(state => state.reportSeen);

  // A forgotten tab in the background holds no connection: friends don't see it online either. But
  // nobody is left in the middle of a chat.
  const isPageActive = usePageActive();
  const isListening =
    isPageActive || incoming !== null || outgoing?.status === 'pending' || connectedWith !== null;

  const sessionRef = useRef<PeerSession | null>(null);
  // Signals that arrive before the session is created wait here, then are delivered in order.
  const pendingSignalsRef = useRef<PeerSignal[]>([]);

  // Warm the ICE-server cache so a connection can read it without waiting (#320).
  useEffect(() => {
    void loadIceServers();
  }, []);

  // Forget everything when the user leaves.
  useEffect(() => {
    if (me === null) reset();
  }, [me, reset]);

  // Listen on the inbox while signed in.
  useEffect(() => {
    if (!me || !isListening) return;
    // Somebody else signed in, perhaps in another tab: nothing of the first person's chats is theirs.
    if (useChatStore.getState().me !== me) reset();
    useChatStore.setState({ me });
    const stop = watchChatInbox(me, {
      onListening: isReady => useChatStore.setState({ isReady }),
      onRequest: receiveRequest,
      onResponse: receiveResponse,
      onCancel: receiveCancel,
      // Connection setup only reaches the session for the friend it is from. If the session isn't
      // ready yet, hold the signal and deliver it once it is, so an early offer is never lost.
      onSignal: (from, signal) => {
        if (useChatStore.getState().connectedWith !== from) return;
        if (sessionRef.current) sessionRef.current.deliver(signal);
        else pendingSignalsRef.current.push(signal);
      }
    });
    return () => {
      useChatStore.setState({ isReady: false });
      stop();
    };
  }, [me, isListening, receiveRequest, receiveResponse, receiveCancel, reset]);

  // Every open tab shows the ask; an answer in one of them takes it away in the others.
  const tabsRef = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (!me || typeof BroadcastChannel === 'undefined') return;
    const tabs = new BroadcastChannel(`skyhood:chat:${me}`);
    tabs.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (data === useChatStore.getState().incoming) clearIncoming();
    };
    tabsRef.current = tabs;
    return () => {
      tabsRef.current = null;
      tabs.close();
    };
  }, [me, clearIncoming]);
  const respond = (accept: boolean): void => {
    tabsRef.current?.postMessage(incoming);
    void answer(accept);
  };

  // Messages that came while the user was in another tab are seen once they are back, and the friend
  // is told once the connection is back too.
  useEffect(() => {
    if (status !== 'connected') return;
    reportSeen();
    document.addEventListener('visibilitychange', reportSeen);
    return () => document.removeEventListener('visibilitychange', reportSeen);
  }, [status, reportSeen]);

  // Open the direct WebRTC connection once an ask is accepted (#317).
  useEffect(() => {
    if (connectedWith === null || role === null) return;
    if (!peerConnectionSupported()) {
      setStatus('failed');
      return;
    }
    const friend = connectedWith;
    let cancelled = false;
    pendingSignalsRef.current = [];

    // Wait for the ICE servers first, so a relay-only connection actually has a TURN server. The
    // relay preference is read here, at the start, so toggling it never disturbs a live chat.
    void loadIceServers().finally(() => {
      if (cancelled) return;
      const { relayOnly } = useChatPrefsStore.getState();
      // Never directly instead: that would show the address the user wanted to hide.
      if (relayOnly && !canRelay()) {
        setStatus('failed');
        return;
      }
      const session = startPeerSession({
        role,
        send: signal => void signalPeer(friend, signal),
        relayOnly,
        onStatus: setStatus,
        // Wire the open data channel to the conversation (#318).
        onChannel: (channel, readFingerprints) =>
          attachChannel(
            openChatChannel(
              channel,
              {
                onOpen: () => setStatus('connected'),
                onText: receiveMessage,
                onPhoto: receivePhoto,
                onTyping: markPeerTyping,
                onSeen: markSeen,
                onCode: setSafetyCode,
                onCodeBroken: () => {
                  sessionRef.current?.close();
                  setStatus('unverified');
                },
                onEnd: closeConnected,
                onClose: () => setStatus('closed')
              },
              { role, readFingerprints }
            )
          )
      });
      sessionRef.current = session;
      // Deliver anything that arrived while the ICE servers were loading.
      for (const signal of pendingSignalsRef.current) session.deliver(signal);
      pendingSignalsRef.current = [];
    });

    return () => {
      cancelled = true;
      sessionRef.current?.close();
      sessionRef.current = null;
      pendingSignalsRef.current = [];
    };
  }, [
    connectedWith,
    role,
    setStatus,
    setSafetyCode,
    attachChannel,
    receiveMessage,
    receivePhoto,
    markPeerTyping,
    markSeen,
    closeConnected
  ]);

  useEffect(() => {
    if (connectedWith === null || status !== 'connecting') return;
    const timer = setTimeout(() => setStatus('failed'), CONNECT_MS);
    return () => clearTimeout(timer);
  }, [connectedWith, status, setStatus]);

  // A dropped connection ends the chat if it doesn't come back in time (#319).
  useEffect(() => {
    if (status !== 'reconnecting') return;
    const timer = setTimeout(closeConnected, RECONNECT_MS);
    return () => clearTimeout(timer);
  }, [status, closeConnected]);

  // Names are fetched only while something is on screen; the cache is shared with the friends page.
  const active = incoming ?? outgoing?.to ?? connectedWith;
  const connections = useQuery({
    queryKey: [...PEOPLE_QUERY_KEY, me],
    queryFn: loadConnections,
    enabled: typeof me === 'string' && active !== null
  });
  // For the friends page, in case this person removes the user from their friends.
  const partner = connections.data?.find(({ id }) => id === connectedWith);
  useEffect(() => {
    if (connectedWith === null) return;
    if (partner) rememberPartner(partner);
    else if (useChatStore.getState().lastPartner?.id !== connectedWith)
      rememberPartner({ id: connectedWith, username: null, display_name: null });
  }, [connectedWith, partner, rememberPartner]);
  const nameOf = (id: string): string => {
    const person = connections.data?.find(({ id: friend }) => friend === id);
    return person ? personName(person) : t.someone;
  };

  // Blocked, perhaps in another tab: that ends the chat with them. Only by a fresh list: an old one
  // may still have a block that was lifted in another tab.
  const isBlocked =
    connections.isSuccess &&
    connections.fetchStatus === 'idle' &&
    connections.data.some(({ id, relation }) => id === connectedWith && relation === 'blocked');
  useEffect(() => {
    if (isBlocked && connectedWith !== null) endChatWith(connectedWith);
  }, [isBlocked, connectedWith, endChatWith]);

  // The window goes away at once, and the focus with it. The bubble looks after its own.
  const [hasEnded, setHasEnded] = useState(false);
  const wasMinimized = useRef(false);
  useEffect(() => {
    if (connectedWith === null) return;
    return () => {
      setHasEnded(true);
      if (!wasMinimized.current && document.activeElement === document.body) focusPage();
    };
  }, [connectedWith]);
  useEffect(() => {
    if (connectedWith !== null) wasMinimized.current = minimized;
  }, [connectedWith, minimized]);
  // Said until something new happens. Then it's over: coming back, it would be read out again.
  if (hasEnded && active !== null) setHasEnded(false);
  useEffect(() => {
    if (!hasEnded) return;
    const timer = setTimeout(() => setHasEnded(false), ENDED_MS);
    return () => clearTimeout(timer);
  }, [hasEnded]);

  const isPhone = useMediaQuery(FULL_SCREEN_QUERY);
  const isTalking = status === 'connected' || status === 'reconnecting';
  const actions = (
    <ChatActions
      safetyCode={safetyCode}
      friendName={isPhone && connectedWith ? nameOf(connectedWith) : undefined}
      onEnd={endChat}
    />
  );

  // The user's own ask runs out of time.
  useEffect(() => {
    if (outgoing?.status !== 'pending') return;
    const timer = setTimeout(expireOutgoing, WAIT_MS);
    return () => clearTimeout(timer);
  }, [outgoing, expireOutgoing]);

  // A resolved ask clears itself after a moment.
  useEffect(() => {
    if (!outgoing || outgoing.status === 'pending') return;
    const timer = setTimeout(clearOutgoing, RESOLVED_MS);
    return () => clearTimeout(timer);
  }, [outgoing, clearOutgoing]);

  // An unanswered incoming ask disappears.
  useEffect(() => {
    if (incoming === null) return;
    const timer = setTimeout(clearIncoming, WAIT_MS);
    return () => clearTimeout(timer);
  }, [incoming, clearIncoming]);

  return (
    <>
      {/* An ask needs an explicit choice: the overlay can't decline it (#76). */}
      <Dialog
        open={incoming !== null}
        onClose={() => respond(false)}
        dismissible={false}
        title={incoming ? t.request.title(nameOf(incoming)) : ''}>
        {incoming && <ChatRequest key={incoming} onAnswer={respond} />}
      </Dialog>

      {/* Before the window: when both go away, the bubble still sees where the focus was. */}
      {connectedWith && minimized && <ChatBubble friendName={nameOf(connectedWith)} />}

      {connectedWith && (
        // The overlay can't close a chat; the header button minimizes it, and "End" ends it.
        <Dialog
          open={!minimized}
          onClose={minimize}
          dismissible={false}
          // Next to the buttons a phone has room for the name only.
          title={
            isPhone && isTalking ? nameOf(connectedWith) : t.connected.title(nameOf(connectedWith))
          }
          closeLabel={t.window.minimize}
          closeIcon={<Icon name="chevron-down" />}
          hasOwnScroll
          isFullScreenOnPhone
          headerActions={isPhone && isTalking && actions}>
          {isTalking ? (
            <ChatWindow
              friendName={nameOf(connectedWith)}
              actions={!isPhone && actions}
              reconnecting={status === 'reconnecting'}
            />
          ) : (
            <ChatConnection status={status} onClose={leaveUnconnected} />
          )}
        </Dialog>
      )}

      <ToastArea>
        <div role="status">
          {hasEnded && <p className="sr-only">{t.connected.closed}</p>}
          {outgoing && (
            <div className="pointer-events-auto mt-2 flex items-center gap-3 rounded-lg border border-border bg-card px-6 py-3 text-sm text-text shadow-popover">
              <p>{outgoingText(outgoing, nameOf, t)}</p>
              {outgoing.status === 'pending' && (
                <Button variant="text" onClick={() => void withdraw()}>
                  {t.outgoing.cancel}
                </Button>
              )}
            </div>
          )}
        </div>
      </ToastArea>
    </>
  );
}

type ChatText = ReturnType<typeof usePageT>['chat'];

function outgoingText(outgoing: Outgoing, nameOf: (id: string) => string, t: ChatText): string {
  const name = nameOf(outgoing.to);
  switch (outgoing.status) {
    case 'pending':
      return t.outgoing.waiting(name);
    case 'declined':
      return t.outgoing.declined(name);
    case 'timeout':
      return t.outgoing.timeout(name);
    case 'unavailable':
      return t.outgoing.unavailable(name);
    case 'too_many':
      return t.outgoing.tooMany;
  }
}
