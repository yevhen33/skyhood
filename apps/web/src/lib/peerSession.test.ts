import type { PeerSignal } from '../api/chat';
import { startPeerSession } from './peerSession';

const THEIR_OFFER = 'a=fingerprint:sha-256 AA:01';
const THEIR_ANSWER = 'a=fingerprint:sha-256 AA:02';

/** A WebRTC connection reduced to what peerSession uses. ICE is "complete" at once. */
function fakeConnection() {
  const pc = {
    connectionState: 'new' as RTCPeerConnectionState,
    iceGatheringState: 'complete' as RTCIceGatheringState,
    localDescription: null as { sdp: string } | null,
    remoteDescription: null as { type: string; sdp: string } | null,
    remote: null as { type: string; sdp: string } | null,
    onconnectionstatechange: null as (() => void) | null,
    ondatachannel: null as ((event: { channel: unknown }) => void) | null,
    createDataChannel: vi.fn((label: string) => ({ label })),
    createOffer: vi.fn(() => Promise.resolve({ type: 'offer', sdp: 'local-offer' })),
    createAnswer: vi.fn(() => Promise.resolve({ type: 'answer', sdp: 'local-answer' })),
    setLocalDescription: vi.fn((desc: { sdp: string }) => {
      pc.localDescription = { sdp: desc.sdp };
      return Promise.resolve();
    }),
    setRemoteDescription: vi.fn((desc: { type: string; sdp: string }) => {
      pc.remote = desc;
      pc.remoteDescription = desc;
      return Promise.resolve();
    }),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    close: vi.fn(),
    // Test helper: fire a connection-state change.
    becomes: (state: RTCPeerConnectionState) => {
      pc.connectionState = state;
      pc.onconnectionstatechange?.();
    }
  };
  return pc;
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('startPeerSession', () => {
  it('as the caller, makes the data channel and sends an offer', async () => {
    const pc = fakeConnection();
    const send = vi.fn();
    const onChannel = vi.fn();
    const session = startPeerSession({
      role: 'caller',
      send,
      onStatus: vi.fn(),
      onChannel,
      createConnection: () => pc as unknown as RTCPeerConnection
    });
    await flush();

    expect(pc.createDataChannel).toHaveBeenCalledWith('chat');
    expect(onChannel).toHaveBeenCalledWith({ label: 'chat' }, expect.any(Function));
    expect(send).toHaveBeenCalledWith({ kind: 'offer', sdp: 'local-offer' });

    const answer: PeerSignal = { kind: 'answer', sdp: THEIR_ANSWER };
    session.deliver(answer);
    await flush();
    expect(pc.remote).toEqual({ type: 'answer', sdp: THEIR_ANSWER });
  });

  it.each([
    ['soon with a direct address and one on the relay', ['srflx', 'relay', 'relay'], false, 300],
    ['soon with the relay when the address is hidden', ['relay'], true, 300],
    ['later when a direct address is missing', ['relay', 'relay'], false, 1500],
    ['after a while when no relay answers', ['srflx'], false, 4000]
  ])('sends the offer %s, though a network keeps silent', async (_, types, relayOnly, wait) => {
    vi.useFakeTimers();
    try {
      const events = new EventTarget();
      const pc = Object.assign(fakeConnection(), {
        iceGatheringState: 'gathering' as RTCIceGatheringState,
        addEventListener: events.addEventListener.bind(events),
        removeEventListener: events.removeEventListener.bind(events)
      });
      const send = vi.fn();
      startPeerSession({
        role: 'caller',
        send,
        onStatus: vi.fn(),
        onChannel: vi.fn(),
        relayOnly,
        createConnection: () => pc as unknown as RTCPeerConnection
      });
      await vi.advanceTimersByTimeAsync(0);
      for (const type of types) {
        events.dispatchEvent(Object.assign(new Event('icecandidate'), { candidate: { type } }));
      }
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(send).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(send).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('as the callee, answers an offer and never makes its own offer', async () => {
    const pc = fakeConnection();
    const send = vi.fn();
    const session = startPeerSession({
      role: 'callee',
      send,
      onStatus: vi.fn(),
      onChannel: vi.fn(),
      createConnection: () => pc as unknown as RTCPeerConnection
    });
    await flush();
    expect(send).not.toHaveBeenCalled();
    expect(pc.createDataChannel).not.toHaveBeenCalled();

    session.deliver({ kind: 'offer', sdp: THEIR_OFFER });
    await flush();
    expect(pc.remote).toEqual({ type: 'offer', sdp: THEIR_OFFER });
    expect(send).toHaveBeenCalledWith({ kind: 'answer', sdp: 'local-answer' });
  });

  it('receives the data channel the caller opens', () => {
    const pc = fakeConnection();
    const onChannel = vi.fn();
    startPeerSession({
      role: 'callee',
      send: vi.fn(),
      onStatus: vi.fn(),
      onChannel,
      createConnection: () => pc as unknown as RTCPeerConnection
    });
    pc.ondatachannel?.({ channel: { label: 'chat' } });
    expect(onChannel).toHaveBeenCalledWith({ label: 'chat' }, expect.any(Function));
  });

  it('reports connection status', () => {
    const pc = fakeConnection();
    const onStatus = vi.fn();
    const session = startPeerSession({
      role: 'callee',
      send: vi.fn(),
      onStatus,
      onChannel: vi.fn(),
      createConnection: () => pc as unknown as RTCPeerConnection
    });
    pc.becomes('connected');
    expect(onStatus).toHaveBeenCalledWith('connected');
    pc.becomes('disconnected');
    expect(onStatus).toHaveBeenCalledWith('reconnecting');
    pc.becomes('failed');
    expect(onStatus).toHaveBeenCalledWith('failed');

    session.close();
    expect(pc.close).toHaveBeenCalled();
    onStatus.mockClear();
    pc.becomes('connected');
    expect(onStatus).not.toHaveBeenCalled();
  });

  it('hands over the fingerprints of both ends, by role', async () => {
    const pc = fakeConnection();
    pc.createOffer = vi.fn(() =>
      Promise.resolve({ type: 'offer', sdp: 'a=fingerprint:sha-256 AA:BB' })
    );
    let read: () => unknown = () => undefined;
    const session = startPeerSession({
      role: 'caller',
      send: vi.fn(),
      onStatus: vi.fn(),
      onChannel: (_channel, readFingerprints) => {
        read = readFingerprints;
      },
      createConnection: () => pc as unknown as RTCPeerConnection
    });
    await flush();
    expect(read()).toBeNull();
    session.deliver({ kind: 'answer', sdp: 'a=fingerprint:sha-256 CC:DD' });
    await flush();
    expect(read()).toEqual({ caller: 'AABB', callee: 'CCDD' });
  });

  it('takes only the first description, and none with a doubtful fingerprint', async () => {
    const start = () => {
      const pc = fakeConnection();
      const onStatus = vi.fn();
      const session = startPeerSession({
        role: 'callee',
        send: vi.fn(),
        onStatus,
        onChannel: vi.fn(),
        createConnection: () => pc as unknown as RTCPeerConnection
      });
      return { pc, onStatus, session };
    };
    const good = start();
    good.session.deliver({ kind: 'offer', sdp: THEIR_OFFER });
    good.session.deliver({ kind: 'offer', sdp: 'a=fingerprint:sha-256 EE:EE' });
    await flush();
    expect(good.pc.setRemoteDescription).toHaveBeenCalledTimes(1);
    expect(good.pc.remote?.sdp).toBe(THEIR_OFFER);
    expect(good.onStatus).not.toHaveBeenCalled();

    const bad = start();
    bad.session.deliver({ kind: 'offer', sdp: `${THEIR_OFFER}\r\na=fingerprint:sha-256 EE:EE` });
    await flush();
    expect(bad.pc.setRemoteDescription).not.toHaveBeenCalled();
    expect(bad.onStatus).toHaveBeenCalledWith('failed');
  });
});
