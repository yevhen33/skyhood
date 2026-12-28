import { openChatChannel, MAX_MESSAGE_LENGTH } from './chatChannel';

/** An RTCDataChannel reduced to what the protocol uses. */
function fakeDataChannel(readyState: RTCDataChannelState = 'open') {
  const dc = {
    readyState,
    binaryType: '' as string,
    bufferedAmount: 0,
    bufferedAmountLowThreshold: 0,
    sent: [] as unknown[],
    onopen: null as (() => void) | null,
    onclose: null as (() => void) | null,
    onmessage: null as ((event: { data: unknown }) => void) | null,
    send: vi.fn((data: unknown) =>
      dc.sent.push(typeof data === 'string' ? JSON.parse(data) : data)
    ),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    close: vi.fn(() => {
      dc.readyState = 'closed';
    }),
    // An ArrayBuffer is a binary chunk; a plain object is JSON-encoded like a real text message.
    receive: (data: unknown) => {
      const payload =
        typeof data === 'string' || data instanceof ArrayBuffer ? data : JSON.stringify(data);
      dc.onmessage?.({ data: payload });
    }
  };
  return dc;
}

const handlers = () => ({
  onOpen: vi.fn(),
  onText: vi.fn(),
  onTyping: vi.fn(),
  onSeen: vi.fn(),
  onEnd: vi.fn(),
  onPhoto: vi.fn(),
  onClose: vi.fn()
});

describe('openChatChannel', () => {
  it('fires onOpen at once when the channel is already open', () => {
    const dc = fakeDataChannel('open');
    const h = handlers();
    openChatChannel(dc as unknown as RTCDataChannel, h);
    expect(h.onOpen).toHaveBeenCalled();
  });

  it('sends text, typing, seen and bye in the wire format', () => {
    const dc = fakeDataChannel();
    const channel = openChatChannel(dc as unknown as RTCDataChannel, handlers());
    channel.sendText('  hello  ');
    channel.sendTyping();
    channel.sendSeen();
    channel.end();
    expect(dc.sent).toEqual([
      { t: 'msg', text: 'hello' },
      { t: 'typing' },
      { t: 'seen' },
      { t: 'bye' }
    ]);
  });

  it('dispatches an incoming seen receipt', () => {
    const dc = fakeDataChannel();
    const h = handlers();
    openChatChannel(dc as unknown as RTCDataChannel, h);
    dc.receive({ t: 'seen' });
    expect(h.onSeen).toHaveBeenCalled();
  });

  it('does not send an empty line, or anything on a closed channel', () => {
    const open = fakeDataChannel();
    const channel = openChatChannel(open as unknown as RTCDataChannel, handlers());
    channel.sendText('   ');
    expect(open.sent).toHaveLength(0);

    const closed = fakeDataChannel('connecting');
    const other = openChatChannel(closed as unknown as RTCDataChannel, handlers());
    other.sendText('hi');
    expect(closed.sent).toHaveLength(0);
  });

  it('caps an outgoing line at the limit', () => {
    const dc = fakeDataChannel();
    const channel = openChatChannel(dc as unknown as RTCDataChannel, handlers());
    channel.sendText('x'.repeat(MAX_MESSAGE_LENGTH + 50));
    expect(dc.sent[0]).toEqual({ t: 'msg', text: 'x'.repeat(MAX_MESSAGE_LENGTH) });
  });

  it('dispatches incoming text, typing and bye', () => {
    const dc = fakeDataChannel();
    const h = handlers();
    openChatChannel(dc as unknown as RTCDataChannel, h);
    dc.receive({ t: 'msg', text: '  hi there  ' });
    expect(h.onText).toHaveBeenCalledWith('hi there');
    dc.receive({ t: 'typing' });
    expect(h.onTyping).toHaveBeenCalled();
    dc.receive({ t: 'bye' });
    expect(h.onEnd).toHaveBeenCalled();
  });

  it('ignores malformed or non-JSON data', () => {
    const dc = fakeDataChannel();
    const h = handlers();
    openChatChannel(dc as unknown as RTCDataChannel, h);
    dc.onmessage?.({ data: 'not json' });
    dc.receive({ t: 'unknown' });
    dc.receive({ nope: true });
    expect(h.onText).not.toHaveBeenCalled();
    expect(h.onTyping).not.toHaveBeenCalled();
    expect(h.onEnd).not.toHaveBeenCalled();
  });

  it('closes the channel and detaches its handlers', () => {
    const dc = fakeDataChannel();
    const channel = openChatChannel(dc as unknown as RTCDataChannel, handlers());
    channel.close();
    expect(dc.close).toHaveBeenCalled();
    expect(dc.onmessage).toBeNull();
  });

  it('sends a photo as a header followed by binary chunks', async () => {
    const dc = fakeDataChannel();
    const channel = openChatChannel(dc as unknown as RTCDataChannel, handlers());
    const bytes = new Uint8Array(20 * 1024).fill(7);
    await channel.sendPhoto(new Blob([bytes], { type: 'image/jpeg' }));
    expect(dc.sent[0]).toEqual({ t: 'photo', mime: 'image/jpeg', size: 20 * 1024, chunks: 2 });
    expect(dc.sent).toHaveLength(3);
    expect(dc.sent[1]).toBeInstanceOf(ArrayBuffer);
    expect(dc.binaryType).toBe('arraybuffer');
  });

  it('reassembles a received photo into one blob', () => {
    const dc = fakeDataChannel();
    const h = handlers();
    openChatChannel(dc as unknown as RTCDataChannel, h);
    dc.receive({ t: 'photo', mime: 'image/jpeg', size: 6, chunks: 2 });
    dc.receive(new Uint8Array([1, 2, 3]).buffer);
    expect(h.onPhoto).not.toHaveBeenCalled();
    dc.receive(new Uint8Array([4, 5, 6]).buffer);
    expect(h.onPhoto).toHaveBeenCalledTimes(1);
    const blob = h.onPhoto.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe('image/jpeg');
    expect(blob.size).toBe(6);
  });

  it('ignores a photo header with an absurd size', () => {
    const dc = fakeDataChannel();
    const h = handlers();
    openChatChannel(dc as unknown as RTCDataChannel, h);
    dc.receive({ t: 'photo', mime: 'image/jpeg', size: 999_999_999, chunks: 1 });
    dc.receive(new Uint8Array([1]).buffer);
    expect(h.onPhoto).not.toHaveBeenCalled();
  });

  it.each(['text/html', 'image/svg+xml', ''])('refuses a photo of the type "%s"', mime => {
    const dc = fakeDataChannel();
    const h = handlers();
    openChatChannel(dc as unknown as RTCDataChannel, h);
    dc.receive({ t: 'photo', mime, size: 1, chunks: 1 });
    dc.receive(new Uint8Array([1]).buffer);
    expect(h.onPhoto).not.toHaveBeenCalled();
  });

  it('sends photos one after another, never mixed', async () => {
    const dc = fakeDataChannel();
    dc.bufferedAmount = 2 * 1024 * 1024;
    const waiting: (() => void)[] = [];
    dc.addEventListener.mockImplementation((name: string, listener: () => void) => {
      if (name === 'bufferedamountlow') waiting.push(listener);
    });
    const channel = openChatChannel(dc as unknown as RTCDataChannel, handlers());
    const first = channel.sendPhoto(new Blob([new Uint8Array(20_000)], { type: 'image/jpeg' }));
    const second = channel.sendPhoto(new Blob([new Uint8Array(5)], { type: 'image/png' }));
    await vi.waitFor(() => expect(waiting).toHaveLength(1));
    expect(dc.sent).toHaveLength(1);
    dc.bufferedAmount = 0;
    waiting[0]?.();
    expect(await Promise.all([first, second])).toEqual([true, true]);
    const order = dc.sent.map(item =>
      item instanceof ArrayBuffer ? item.byteLength : (item as { mime: string }).mime
    );
    expect(order).toEqual(['image/jpeg', 16_384, 3616, 'image/png', 5]);
  });

  it('reports a photo that was not sent, and drops one bigger than announced', async () => {
    const closed = openChatChannel(
      fakeDataChannel('closed') as unknown as RTCDataChannel,
      handlers()
    );
    expect(await closed.sendPhoto(new Blob(['x']))).toBe(false);

    const dc = fakeDataChannel();
    const h = handlers();
    openChatChannel(dc as unknown as RTCDataChannel, h);
    dc.receive({ t: 'photo', mime: 'image/png', size: 2, chunks: 1 });
    dc.receive(new ArrayBuffer(3));
    expect(h.onPhoto).not.toHaveBeenCalled();
  });
});
