import type { PeerSignal } from '../api/chat';
import { currentIceServers } from '../api/iceServers';
import { extractFingerprint, type Fingerprints } from './safetyCode';

/**
 * One WebRTC connection between two friends (#317, part of #76). The caller (who asked) makes the
 * offer and the data channel; the callee answers. ICE candidates are gathered fully and sent inside
 * the offer and answer, so only two short messages cross the signalling channel. Once the direct
 * channel is open, messages go browser to browser and never touch the server.
 */

export type PeerStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'failed'
  | 'closed'
  /** Stopped: there is no safety code, so somebody could be in the middle. */
  | 'unverified';

export interface PeerSessionOptions {
  /** The caller asked for the chat; the callee accepted. Only the caller makes the offer. */
  role: 'caller' | 'callee';
  /** Sends one piece of setup to the other side (via signal_peer). */
  send: (signal: PeerSignal) => void;
  onStatus: (status: PeerStatus) => void;
  /** The data channel, for the text UI (#318), and what the safety code is made of (#319). */
  onChannel: (channel: RTCDataChannel, readFingerprints: () => Fingerprints | null) => void;
  /** Only connect through a relay, which hides the user's IP from the other person (#320). */
  relayOnly?: boolean;
  /** Injected in tests; defaults to a real connection with the loaded ICE servers. */
  createConnection?: () => RTCPeerConnection;
}

export interface PeerSession {
  /** Feed in a piece of setup received from the other side. */
  deliver: (signal: PeerSignal) => void;
  close: () => void;
}

/** Whether the browser can make a WebRTC connection at all. */
export function peerConnectionSupported(): boolean {
  return typeof RTCPeerConnection !== 'undefined';
}

function defaultConnection(relayOnly: boolean): RTCPeerConnection {
  return new RTCPeerConnection({
    iceServers: currentIceServers(),
    iceTransportPolicy: relayOnly ? 'relay' : 'all'
  });
}

/** Give up waiting for ICE after this long and send whatever candidates we have. */
const ICE_GATHER_TIMEOUT_MS = 4000;

/** With all the kinds of address there are, for one more that is almost there. */
const ICE_LATE_MS = 300;
/** For the address of a direct connection after the one on the relay, whose traffic is limited. */
const ICE_DIRECT_MS = 1500;

/**
 * Resolves once ICE gathering has finished, so the local description carries every candidate. A
 * network that doesn't answer keeps it from finishing for many seconds, so with an address on the
 * relay, which works from everywhere, the wait is short; and without one there is a timeout.
 */
function iceComplete(pc: RTCPeerConnection, relayOnly: boolean): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(resolve => {
    const finish = (): void => {
      pc.removeEventListener('icegatheringstatechange', check);
      pc.removeEventListener('icecandidate', onCandidate);
      clearTimeout(timer);
      resolve();
    };
    const check = (): void => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    let timer = setTimeout(finish, ICE_GATHER_TIMEOUT_MS);
    let hasRelay = false;
    // There is none to wait for when the address must stay hidden.
    let hasDirect = relayOnly;
    let wait = ICE_GATHER_TIMEOUT_MS;
    const onCandidate = ({ candidate }: RTCPeerConnectionIceEvent): void => {
      if (candidate?.type === 'relay') hasRelay = true;
      else if (candidate?.type === 'srflx') hasDirect = true;
      const next = !hasRelay ? ICE_GATHER_TIMEOUT_MS : hasDirect ? ICE_LATE_MS : ICE_DIRECT_MS;
      // Only ever shorter: more addresses of a kind that is there must not prolong the wait.
      if (next >= wait) return;
      wait = next;
      clearTimeout(timer);
      timer = setTimeout(finish, wait);
    };
    pc.addEventListener('icegatheringstatechange', check);
    pc.addEventListener('icecandidate', onCandidate);
  });
}

export function startPeerSession({
  role,
  send,
  onStatus,
  onChannel,
  relayOnly = false,
  createConnection
}: PeerSessionOptions): PeerSession {
  const pc = (createConnection ?? (() => defaultConnection(relayOnly)))();
  let closed = false;
  let hasRemote = false;

  /** Of the two ends as this connection uses them; known once the channel is open. */
  const readFingerprints = (): Fingerprints | null => {
    const local = extractFingerprint(pc.localDescription?.sdp ?? '');
    const remote = extractFingerprint(pc.remoteDescription?.sdp ?? '');
    if (!local || !remote) return null;
    return role === 'caller'
      ? { caller: local, callee: remote }
      : { caller: remote, callee: local };
  };

  pc.onconnectionstatechange = () => {
    if (closed) return;
    switch (pc.connectionState) {
      case 'connected':
        onStatus('connected');
        break;
      case 'failed':
        onStatus('failed');
        break;
      // A brief drop may recover on its own; the caller decides how long to wait.
      case 'disconnected':
        onStatus('reconnecting');
        break;
      case 'closed':
        onStatus('closed');
        break;
    }
  };

  const sendLocal = async (kind: 'offer' | 'answer'): Promise<void> => {
    await iceComplete(pc, relayOnly);
    if (!closed && pc.localDescription) send({ kind, sdp: pc.localDescription.sdp });
  };

  if (role === 'caller') {
    onChannel(pc.createDataChannel('chat'), readFingerprints);
    void (async () => {
      await pc.setLocalDescription(await pc.createOffer());
      await sendLocal('offer');
    })().catch(() => onStatus('failed'));
  } else {
    pc.ondatachannel = event => {
      pc.ondatachannel = null;
      onChannel(event.channel, readFingerprints);
    };
  }

  const deliver = async (signal: PeerSignal): Promise<void> => {
    // Once: a second description could move the chat to another certificate after the codes were compared.
    if (closed || hasRemote || signal.kind !== (role === 'callee' ? 'offer' : 'answer')) return;
    hasRemote = true;
    if (!extractFingerprint(signal.sdp)) throw new Error('no single fingerprint');
    if (signal.kind === 'offer') {
      await pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await sendLocal('answer');
    } else {
      await pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
    }
  };

  return {
    deliver: signal => void deliver(signal).catch(() => onStatus('failed')),
    close: () => {
      closed = true;
      pc.close();
    }
  };
}
