import { cancelChat, requestChat, respondChat, ChatError } from '../api/chat';
import { preparePhoto, PhotoRejected } from '../lib/image';
import { useChatStore } from './chatStore';

vi.mock('../api/chat', () => ({
  requestChat: vi.fn(),
  respondChat: vi.fn(),
  cancelChat: vi.fn(),
  ChatError: class ChatError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }
}));

vi.mock('../lib/image', () => ({
  preparePhoto: vi.fn(),
  PhotoRejected: class PhotoRejected extends Error {
    reason: string;
    constructor(reason: string) {
      super(reason);
      this.reason = reason;
    }
  }
}));

const get = () => useChatStore.getState();

function fakeChannel() {
  return {
    sendText: vi.fn(),
    sendTyping: vi.fn(),
    sendPhoto: vi.fn(() => Promise.resolve(true)),
    sendSeen: vi.fn(),
    end: vi.fn(),
    close: vi.fn()
  };
}

describe('chatStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:photo');
    URL.revokeObjectURL = vi.fn();
    get().reset();
    vi.mocked(requestChat).mockResolvedValue('sent');
    vi.mocked(respondChat).mockResolvedValue('sent');
    vi.mocked(cancelChat).mockResolvedValue('sent');
  });

  it('asks a friend and keeps the ask pending', async () => {
    await get().ask('friend-1');
    expect(requestChat).toHaveBeenCalledWith('friend-1');
    expect(get().outgoing).toEqual({ to: 'friend-1', status: 'pending' });
  });

  it('marks the ask unavailable when the friend cannot be reached', async () => {
    vi.mocked(requestChat).mockResolvedValue('unavailable');
    await get().ask('friend-1');
    expect(get().outgoing).toEqual({ to: 'friend-1', status: 'unavailable' });
  });

  it('marks the ask too_many when the rate limit refuses it', async () => {
    vi.mocked(requestChat).mockRejectedValue(new ChatError(429, 'too_many_requests'));
    await get().ask('friend-1');
    expect(get().outgoing).toEqual({ to: 'friend-1', status: 'too_many' });
  });

  it('does not start a second ask while one is pending', async () => {
    await get().ask('friend-1');
    await get().ask('friend-2');
    expect(requestChat).toHaveBeenCalledTimes(1);
    expect(get().outgoing?.to).toBe('friend-1');
  });

  it('connects when the friend accepts, and keeps the decline otherwise', () => {
    useChatStore.setState({ outgoing: { to: 'friend-1', status: 'pending' } });
    get().receiveResponse('friend-1', true);
    expect(get().connectedWith).toBe('friend-1');
    expect(get().role).toBe('caller');
    expect(get().status).toBe('connecting');
    expect(get().outgoing).toBeNull();

    get().reset();
    useChatStore.setState({ outgoing: { to: 'friend-1', status: 'pending' } });
    get().receiveResponse('friend-1', false);
    expect(get().connectedWith).toBeNull();
    expect(get().outgoing).toEqual({ to: 'friend-1', status: 'declined' });
  });

  it('ignores a response for someone other than the pending ask', () => {
    useChatStore.setState({ outgoing: { to: 'friend-1', status: 'pending' } });
    get().receiveResponse('friend-2', true);
    expect(get().connectedWith).toBeNull();
    expect(get().outgoing?.to).toBe('friend-1');
  });

  it('shows one incoming ask and refuses a second while busy', () => {
    get().receiveRequest('friend-1');
    expect(get().incoming).toBe('friend-1');
    get().receiveRequest('friend-2');
    expect(get().incoming).toBe('friend-1');
  });

  it('clears an incoming ask only when the right friend cancels', () => {
    get().receiveRequest('friend-1');
    get().receiveCancel('friend-2');
    expect(get().incoming).toBe('friend-1');
    get().receiveCancel('friend-1');
    expect(get().incoming).toBeNull();
  });

  it('accepts an incoming ask: connects and tells the friend', async () => {
    get().receiveRequest('friend-1');
    await get().answer(true);
    expect(get().incoming).toBeNull();
    expect(get().connectedWith).toBe('friend-1');
    expect(get().role).toBe('callee');
    expect(respondChat).toHaveBeenCalledWith('friend-1', true);
  });

  it('declines an incoming ask without connecting', async () => {
    get().receiveRequest('friend-1');
    await get().answer(false);
    expect(get().incoming).toBeNull();
    expect(get().connectedWith).toBeNull();
    expect(respondChat).toHaveBeenCalledWith('friend-1', false);
  });

  it('withdraws a pending ask and tells the friend', async () => {
    useChatStore.setState({ outgoing: { to: 'friend-1', status: 'pending' } });
    await get().withdraw();
    expect(get().outgoing).toBeNull();
    expect(cancelChat).toHaveBeenCalledWith('friend-1');
  });

  it('times out a pending ask and tells the friend', () => {
    useChatStore.setState({ outgoing: { to: 'friend-1', status: 'pending' } });
    get().expireOutgoing();
    expect(get().outgoing).toEqual({ to: 'friend-1', status: 'timeout' });
    expect(cancelChat).toHaveBeenCalledWith('friend-1');
  });

  it('does not ask while already connected', async () => {
    useChatStore.setState({ connectedWith: 'friend-1' });
    await get().ask('friend-2');
    expect(requestChat).not.toHaveBeenCalled();
  });

  it('sends a message over the channel and keeps a local copy', () => {
    const channel = fakeChannel();
    get().attachChannel(channel);
    get().sendMessage('  hello  ');
    expect(channel.sendText).toHaveBeenCalledWith('hello');
    expect(get().messages).toEqual([
      { id: expect.any(Number), mine: true, at: expect.any(Number), text: 'hello' }
    ]);
  });

  it('ignores an empty message and sends nothing', () => {
    const channel = fakeChannel();
    get().attachChannel(channel);
    get().sendMessage('   ');
    expect(channel.sendText).not.toHaveBeenCalled();
    expect(get().messages).toHaveLength(0);
  });

  it('adds a received message and clears the typing hint', () => {
    get().markPeerTyping();
    get().receiveMessage('hi there');
    expect(get().messages).toEqual([
      { id: expect.any(Number), mine: false, at: expect.any(Number), text: 'hi there' }
    ]);
    expect(get().peerTyping).toBe(false);
  });

  it('tracks the typing hint with a tick so the UI can restart its timer', () => {
    get().markPeerTyping();
    expect(get().peerTyping).toBe(true);
    const tick = get().typingTick;
    get().markPeerTyping();
    expect(get().typingTick).toBe(tick + 1);
    get().clearPeerTyping();
    expect(get().peerTyping).toBe(false);
  });

  it('ends the chat: tells the friend, closes the channel and clears everything', () => {
    const channel = fakeChannel();
    useChatStore.setState({ connectedWith: 'friend-1', role: 'caller', status: 'connected' });
    get().attachChannel(channel);
    get().receiveMessage('hi');
    get().endChat();
    expect(channel.end).toHaveBeenCalled();
    expect(channel.close).toHaveBeenCalled();
    expect(get().connectedWith).toBeNull();
    expect(get().messages).toHaveLength(0);
    expect(get().channel).toBeNull();
  });

  it('closes the channel on reset', () => {
    const channel = fakeChannel();
    get().attachChannel(channel);
    get().reset();
    expect(channel.close).toHaveBeenCalled();
    expect(get().channel).toBeNull();
  });

  it('adds a received photo as a message with an object URL', () => {
    get().receivePhoto(new Blob(['x'], { type: 'image/jpeg' }));
    expect(get().messages).toEqual([
      { id: expect.any(Number), mine: false, at: expect.any(Number), photoUrl: 'blob:photo' }
    ]);
  });

  it('sends a prepared photo and keeps a local copy', async () => {
    const channel = fakeChannel();
    get().attachChannel(channel);
    const prepared = new Blob(['y'], { type: 'image/jpeg' });
    vi.mocked(preparePhoto).mockResolvedValue(prepared);
    await get().sendPhoto(new File(['y'], 'p.jpg', { type: 'image/jpeg' }));
    expect(channel.sendPhoto).toHaveBeenCalledWith(prepared);
    expect(get().messages).toEqual([
      { id: expect.any(Number), mine: true, at: expect.any(Number), photoUrl: 'blob:photo' }
    ]);
    expect(get().photoError).toBeNull();
  });

  it('records why a photo was rejected', async () => {
    const channel = fakeChannel();
    get().attachChannel(channel);
    vi.mocked(preparePhoto).mockRejectedValue(new PhotoRejected('too_big'));
    await get().sendPhoto(new File(['y'], 'p.jpg', { type: 'image/jpeg' }));
    expect(get().photoError).toBe('too_big');
    expect(channel.sendPhoto).not.toHaveBeenCalled();
    expect(get().messages).toHaveLength(0);
  });

  it('revokes photo URLs when the chat closes', () => {
    get().receivePhoto(new Blob(['x'], { type: 'image/jpeg' }));
    useChatStore.setState({ connectedWith: 'friend-1' });
    get().closeConnected();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:photo');
  });

  it('tells a blocked person that a chat that is still connecting is over', async () => {
    const channel = fakeChannel();
    useChatStore.setState({ connectedWith: 'friend-1', status: 'connecting' });
    get().attachChannel(channel);
    get().endChatWith('friend-1');
    expect(get().connectedWith).toBeNull();
    await vi.waitFor(() => expect(cancelChat).toHaveBeenCalledWith('friend-1'));
  });

  it('says goodbye to a blocked person in an open chat, and leaves a chat with another', () => {
    const channel = fakeChannel();
    useChatStore.setState({ connectedWith: 'friend-1', status: 'connected' });
    get().attachChannel(channel);
    get().endChatWith('friend-2');
    expect(get().connectedWith).toBe('friend-1');
    get().endChatWith('friend-1');
    expect(channel.end).toHaveBeenCalledOnce();
    expect(get().connectedWith).toBeNull();
  });

  it('takes back an ask to a blocked person, so that accepting it opens nothing', () => {
    useChatStore.setState({
      outgoing: { to: 'friend-1', status: 'pending' },
      incoming: 'friend-1'
    });
    get().endChatWith('friend-1');
    expect(cancelChat).toHaveBeenCalledWith('friend-1');
    get().receiveResponse('friend-1', true);
    expect(get().incoming).toBeNull();
    expect(get().connectedWith).toBeNull();
  });

  it('remembers up to which message the friend has seen', () => {
    useChatStore.setState({ connectedWith: 'friend-1' });
    get().attachChannel(fakeChannel());
    get().markSeen();
    expect(get().seenUpTo).toBeNull();
    get().sendMessage('hello');
    get().receiveMessage('hi');
    get().markSeen();
    const [hello] = get().messages;
    expect(get().seenUpTo).toBe(hello?.id);
    // A new message isn't seen yet, and the earlier one stays so.
    get().sendMessage('hello again');
    expect(get().seenUpTo).toBe(hello?.id);
    get().markSeen();
    expect(get().seenUpTo).toBe(get().messages.at(-1)?.id);
  });

  it('tells the friend their message was seen on receipt', () => {
    const channel = fakeChannel();
    get().attachChannel(channel);
    get().receiveMessage('hi');
    expect(channel.sendSeen).toHaveBeenCalled();
  });

  it('does not mark incoming messages seen while minimized', () => {
    useChatStore.setState({ connectedWith: 'friend-1' });
    const channel = fakeChannel();
    get().attachChannel(channel);
    get().minimize();
    get().receiveMessage('hi while away');
    expect(channel.sendSeen).not.toHaveBeenCalled();
    // Opening the chat again reports the backlog as seen.
    get().restore();
    expect(get().minimized).toBe(false);
    expect(channel.sendSeen).toHaveBeenCalledTimes(1);
  });

  it('does not mark incoming messages seen in a tab nobody looks at', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const channel = fakeChannel();
    get().attachChannel(channel);
    get().receiveMessage('hi');
    expect(channel.sendSeen).not.toHaveBeenCalled();
    visibility.mockReturnValue('visible');
    get().reportSeen();
    expect(channel.sendSeen).toHaveBeenCalledTimes(1);
    // Nothing new: the friend's next message may still be on its way.
    get().reportSeen();
    expect(channel.sendSeen).toHaveBeenCalledTimes(1);
    visibility.mockRestore();
  });

  it('keeps an unsent line while minimized, and forgets it with the chat', () => {
    useChatStore.setState({ connectedWith: 'friend-1' });
    get().setDraft('half a li');
    get().minimize();
    get().restore();
    expect(get().draft).toBe('half a li');
    get().closeConnected();
    expect(get().draft).toBe('');
  });

  describe('when both ask each other', () => {
    const cross = async () => {
      await get().ask('friend');
      get().receiveRequest('friend');
    };

    it('leaves one role when only the friend accepts', async () => {
      await cross();
      get().receiveResponse('friend', true);
      expect(get()).toMatchObject({ role: 'caller', incoming: null, outgoing: null });
    });

    it.each([
      ['a', 'caller'],
      ['z', 'callee']
    ])('lets the ids decide when both accept, in any order (%s)', async (me, role) => {
      useChatStore.setState({ me });
      await cross();
      await get().answer(true);
      expect(get()).toMatchObject({ role: 'callee', outgoing: null });
      get().receiveResponse('friend', true);
      expect(get()).toMatchObject({ role, connectedWith: 'friend' });

      get().closeConnected();
      get().receiveRequest('friend');
      // The own ask is gone already when the friend's answer comes.
      get().receiveResponse('friend', true);
      expect(get().connectedWith).toBeNull();
      await get().answer(true);
      expect(get()).toMatchObject({ role, connectedWith: 'friend' });
    });

    it('takes an accepted ask whose reply was lost', async () => {
      vi.mocked(requestChat).mockRejectedValue(new Error('offline'));
      await get().ask('friend');
      get().receiveResponse('friend', true);
      expect(get()).toMatchObject({ role: 'caller', connectedWith: 'friend' });
    });
  });

  it('tells the friend about leaving before the chat is connected', async () => {
    get().receiveRequest('friend');
    await get().answer(true);
    get().leaveUnconnected();
    expect(get().connectedWith).toBeNull();
    await vi.waitFor(() => expect(cancelChat).toHaveBeenCalledWith('friend'));
  });

  it('cancels only after its answer has arrived', async () => {
    let arrive: (outcome: 'sent') => void = () => {};
    vi.mocked(respondChat).mockReturnValue(new Promise(resolve => (arrive = resolve)));
    get().receiveRequest('friend');
    const answering = get().answer(true);
    get().leaveUnconnected();
    await Promise.resolve();
    expect(cancelChat).not.toHaveBeenCalled();
    arrive('sent');
    await answering;
    await vi.waitFor(() => expect(cancelChat).toHaveBeenCalledWith('friend'));
  });

  it('forgets an old acceptance when the friend asks anew', async () => {
    useChatStore.setState({ me: 'a' });
    get().receiveResponse('friend', true);
    get().receiveRequest('friend');
    await get().answer(true);
    expect(get().role).toBe('callee');
  });

  it('keeps the role of a chat that is on', async () => {
    useChatStore.setState({ me: 'a' });
    get().receiveRequest('friend');
    await get().answer(true);
    get().setStatus('connected');
    get().receiveResponse('friend', true);
    expect(get().role).toBe('callee');
  });

  it('closes with the friend while connecting, but not a chat that is on', async () => {
    get().receiveRequest('friend');
    await get().answer(true);
    get().setStatus('connected');
    get().receiveCancel('friend');
    expect(get().connectedWith).toBe('friend');
    get().setStatus('failed');
    get().receiveCancel('friend');
    expect(get().connectedWith).toBe('friend');
    get().setStatus('connecting');
    get().receiveCancel('friend');
    expect(get().connectedWith).toBeNull();
  });

  it('shows a new ask from a friend after a failed chat', async () => {
    get().receiveRequest('friend');
    await get().answer(true);
    get().setStatus('failed');
    get().receiveRequest('friend');
    expect(get()).toMatchObject({ connectedWith: null, incoming: 'friend' });
  });

  it('keeps a working chat when only the reply to the answer is lost', async () => {
    let lose: (error: Error) => void = () => {};
    vi.mocked(respondChat).mockReturnValue(new Promise((_resolve, reject) => (lose = reject)));
    get().receiveRequest('friend');
    const answering = get().answer(true);
    get().setStatus('connected');
    lose(new Error('offline'));
    await answering;
    expect(get().status).toBe('connected');
  });

  it('withdraws an ask to someone else when accepting', async () => {
    await get().ask('other');
    get().receiveRequest('friend');
    await get().answer(true);
    expect(cancelChat).toHaveBeenCalledWith('other');
    expect(get()).toMatchObject({ connectedWith: 'friend', outgoing: null });
  });

  it('fails at once when the friend cannot hear the answer', async () => {
    vi.mocked(respondChat).mockResolvedValue('unavailable');
    get().receiveRequest('friend');
    await get().answer(true);
    expect(get()).toMatchObject({ connectedWith: 'friend', status: 'failed' });
  });

  it('never shows a photo in the next chat', async () => {
    let finish: (isSent: boolean) => void = () => {};
    const first = fakeChannel();
    first.sendPhoto.mockReturnValue(new Promise<boolean>(resolve => (finish = resolve)));
    vi.mocked(preparePhoto).mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
    useChatStore.setState({ connectedWith: 'ann' });
    get().attachChannel(first);
    const sending = get().sendPhoto(new File(['x'], 'x.jpg'));
    await vi.waitFor(() => expect(first.sendPhoto).toHaveBeenCalled());
    get().closeConnected();
    useChatStore.setState({ connectedWith: 'bob' });
    get().attachChannel(fakeChannel());
    finish(true);
    await sending;
    expect(get()).toMatchObject({ messages: [], photoError: null });
  });

  it('says when a photo was not sent', async () => {
    const channel = fakeChannel();
    channel.sendPhoto.mockResolvedValue(false);
    vi.mocked(preparePhoto).mockResolvedValue(new Blob(['x'], { type: 'image/jpeg' }));
    useChatStore.setState({ connectedWith: 'ann' });
    get().attachChannel(channel);
    await get().sendPhoto(new File(['x'], 'x.jpg'));
    expect(get()).toMatchObject({ messages: [], photoError: 'failed' });
  });
});
