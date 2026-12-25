import { openChatChannel, MAX_MESSAGE_LENGTH } from './chatChannel';

/** An RTCDataChannel reduced to what the protocol uses. */
function fakeDataChannel(readyState: RTCDataChannelState = 'open') {
  const dc = {
    readyState,
    sent: [] as unknown[],
    onopen: null as (() => void) | null,
    onclose: null as (() => void) | null,
    onmessage: null as ((event: { data: unknown }) => void) | null,
    send: vi.fn((data: string) => dc.sent.push(JSON.parse(data))),
    close: vi.fn(() => {
      dc.readyState = 'closed';
    }),
    receive: (data: unknown) =>
      dc.onmessage?.({ data: typeof data === 'string' ? data : JSON.stringify(data) })
  };
  return dc;
}

const handlers = () => ({
  onOpen: vi.fn(),
  onText: vi.fn(),
  onTyping: vi.fn(),
  onEnd: vi.fn(),
  onClose: vi.fn()
});

describe('openChatChannel', () => {
  it('fires onOpen at once when the channel is already open', () => {
    const dc = fakeDataChannel('open');
    const h = handlers();
    openChatChannel(dc as unknown as RTCDataChannel, h);
    expect(h.onOpen).toHaveBeenCalled();
  });

  it('sends text, typing and bye in the wire format', () => {
    const dc = fakeDataChannel();
    const channel = openChatChannel(dc as unknown as RTCDataChannel, handlers());
    channel.sendText('  hello  ');
    channel.sendTyping();
    channel.end();
    expect(dc.sent).toEqual([{ t: 'msg', text: 'hello' }, { t: 'typing' }, { t: 'bye' }]);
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
});
