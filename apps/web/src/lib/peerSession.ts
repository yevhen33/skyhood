import type { PeerSignal } from '../api/chat';
import { currentIceServers } from '../api/iceServers';
import { computeSafetyCode, extractFingerprint } from './safetyCode';

/**
 * One WebRTC connection between two friends (#317, part of #76). The caller (who asked) makes the
 * offer and the data channel; the callee answers. ICE candidates are gathered fully and sent inside
 * the offer and answer, so only two short messages cross the signalling channel. Once the direct
 * channel is open, messages go browser to browser and never touch the server.
 */

export type PeerStatus = 'connecting' | 'connected' | 'reconnecting' | 'failed' | 'closed';

export interface PeerSessionOptions {
  /** The caller asked for the chat; the callee accepted. Only the caller makes the offer. */
  role: 'caller' | 'callee';
  /** Sends one piece of setup to the other side (via signal_peer). */
  send: (signal: PeerSignal) => void;
  onStatus: (status: PeerStatus) => void;
  /** The open data channel, for the text UI (#318). */
  onChannel: (channel: RTCDataChannel) => void;
  /** The safety code to compare, once the connection is up (#319). Null if it can't be read. */
  onSafetyCode?: (code: string | null) => void;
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

/**
 * Resolves once ICE gathering has finished, so the local description carries every candidate — or
 * after a timeout, so a stalled gather (e.g. an unreachable relay) can't leave the offer unsent and
 * the chat stuck on "connecting" forever.
 */
function iceComplete(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(resolve => {
    let done = false;
    const finish = (): void => {
      if (done) return;
      done = true;
      pc.removeEventListener('icegatheringstatechange', check);
      clearTimeout(timer);
      resolve();
    };
    const check = (): void => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const timer = setTimeout(finish, ICE_GATHER_TIMEOUT_MS);
    pc.addEventListener('icegatheringstatechange', check);
  });
}

export function startPeerSession({
  role,
  send,
  onStatus,
  onChannel,
  onSafetyCode,
  relayOnly = false,
  createConnection
}: PeerSessionOptions): PeerSession {
  const pc = (createConnection ?? (() => defaultConnection(relayOnly)))();
  let closed = false;
  let codeDone = false;
  let hasRemote = false;

  const reportSafetyCode = (): void => {
    if (codeDone || !onSafetyCode) return;
    const local = pc.localDescription?.sdp;
    const remote = pc.remoteDescription?.sdp;
    if (!local || !remote) return;
    codeDone = true;
    void computeSafetyCode(local, remote)
      .then(code => {
        if (!closed) onSafetyCode(code);
      })
      .catch(() => {
        if (!closed) onSafetyCode(null);
      });
  };

  pc.onconnectionstatechange = () => {
    if (closed) return;
    switch (pc.connectionState) {
      case 'connected':
        onStatus('connected');
        reportSafetyCode();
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
    await iceComplete(pc);
    if (!closed && pc.localDescription) send({ kind, sdp: pc.localDescription.sdp });
  };

  if (role === 'caller') {
    onChannel(pc.createDataChannel('chat'));
    void (async () => {
      await pc.setLocalDescription(await pc.createOffer());
      await sendLocal('offer');
    })().catch(() => onStatus('failed'));
  } else {
    pc.ondatachannel = event => {
      pc.ondatachannel = null;
      onChannel(event.channel);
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
