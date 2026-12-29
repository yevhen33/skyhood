import { getSupabase } from './supabase';
import {
  cancelChat,
  requestChat,
  respondChat,
  signalPeer,
  watchChatInbox,
  ChatError
} from './chat';

vi.mock('./supabase', () => ({ getSupabase: vi.fn() }));

type BroadcastHandler = (message: { payload: unknown }) => void;

/** A channel of supabase-js, reduced to the broadcast events the inbox uses. */
function fakeChannel(topic: string, options: unknown) {
  const handlers = new Map<string, BroadcastHandler>();
  const channel = {
    topic,
    options,
    on: vi.fn((_type: string, filter: { event: string }, callback: BroadcastHandler) => {
      handlers.set(filter.event, callback);
      return channel;
    }),
    subscribe: vi.fn((_onStatus: (status: string) => void) => channel),
    emit: (event: string, payload: unknown) => handlers.get(event)?.({ payload })
  };
  return channel;
}

function fakeClient() {
  const channels: ReturnType<typeof fakeChannel>[] = [];
  const client = {
    channels,
    channel: vi.fn((topic: string, options: unknown) => {
      const channel = fakeChannel(topic, options);
      channels.push(channel);
      return channel;
    }),
    removeChannel: vi.fn(() => Promise.resolve('ok')),
    rpc: vi.fn()
  };
  vi.mocked(getSupabase).mockResolvedValue(client as never);
  return client;
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('chat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('asks a friend and returns the outcome', async () => {
    const client = fakeClient();
    client.rpc.mockResolvedValue({ data: 'sent', error: null, status: 200 });
    await expect(requestChat('friend-1')).resolves.toBe('sent');
    expect(client.rpc).toHaveBeenCalledWith('request_chat', { friend: 'friend-1' });
  });

  it('passes a refusal through as a code, not an error', async () => {
    const client = fakeClient();
    client.rpc.mockResolvedValue({ data: 'unavailable', error: null, status: 200 });
    await expect(requestChat('stranger')).resolves.toBe('unavailable');
  });

  it('turns a database error into a ChatError with its status', async () => {
    const client = fakeClient();
    client.rpc.mockResolvedValue({ data: null, error: { message: 'too_many' }, status: 429 });
    await expect(requestChat('friend-1')).rejects.toMatchObject({
      name: 'ChatError',
      status: 429
    });
    await expect(requestChat('friend-1')).rejects.toBeInstanceOf(ChatError);
  });

  it('answers and cancels through their own rpcs', async () => {
    const client = fakeClient();
    client.rpc.mockResolvedValue({ data: 'sent', error: null, status: 200 });
    await respondChat('requester-1', true);
    expect(client.rpc).toHaveBeenCalledWith('respond_chat', {
      requester: 'requester-1',
      accept: true
    });
    await cancelChat('friend-1');
    expect(client.rpc).toHaveBeenCalledWith('cancel_chat', { friend: 'friend-1' });
  });

  it('sends WebRTC connection setup to a friend', async () => {
    const client = fakeClient();
    client.rpc.mockResolvedValue({ data: 'sent', error: null, status: 200 });
    await signalPeer('friend-1', { kind: 'offer', sdp: 'local-offer' });
    expect(client.rpc).toHaveBeenCalledWith('signal_peer', {
      friend: 'friend-1',
      body: { kind: 'offer', sdp: 'local-offer' }
    });
  });

  it('listens on the user own private channel and dispatches events', async () => {
    const client = fakeClient();
    const onRequest = vi.fn();
    const onResponse = vi.fn();
    const onCancel = vi.fn();
    const onSignal = vi.fn();
    const stop = watchChatInbox('me-1', {
      onListening: vi.fn(),
      onRequest,
      onResponse,
      onCancel,
      onSignal
    });
    await flush();

    const channel = client.channels.at(0);
    if (!channel) throw new Error('the inbox channel was not created');
    expect(channel.topic).toBe('chat:me-1');
    expect(channel.options).toEqual({ config: { private: true, broadcast: { self: false } } });

    channel.emit('chat_request', { from: 'friend-1' });
    expect(onRequest).toHaveBeenCalledWith('friend-1');
    channel.emit('chat_response', { from: 'friend-1', accepted: true });
    expect(onResponse).toHaveBeenCalledWith('friend-1', true);
    channel.emit('chat_cancelled', { from: 'friend-1' });
    expect(onCancel).toHaveBeenCalledWith('friend-1');
    channel.emit('chat_signal', { from: 'friend-1', kind: 'offer', sdp: 'their-offer' });
    expect(onSignal).toHaveBeenCalledWith('friend-1', { kind: 'offer', sdp: 'their-offer' });

    stop();
    await flush();
    expect(client.removeChannel).toHaveBeenCalledWith(channel);
  });

  const quiet = (onListening = vi.fn()) => ({
    onListening,
    onRequest: vi.fn(),
    onResponse: vi.fn(),
    onCancel: vi.fn(),
    onSignal: vi.fn()
  });

  it('says whether it listens, but not after it was stopped', async () => {
    const client = fakeClient();
    const onListening = vi.fn();
    const stop = watchChatInbox('me-1', quiet(onListening));
    await flush();
    expect(onListening).not.toHaveBeenCalled();
    const report = client.channels.at(0)?.subscribe.mock.calls[0]?.[0];
    report?.('SUBSCRIBED');
    expect(onListening).toHaveBeenLastCalledWith(true);
    report?.('CHANNEL_ERROR');
    expect(onListening).toHaveBeenLastCalledWith(false);
    stop();
    report?.('SUBSCRIBED');
    expect(onListening).toHaveBeenCalledTimes(2);
  });

  it('joins again only after the earlier channel has left', async () => {
    const client = fakeClient();
    let leave = (_result: string) => {};
    client.removeChannel.mockReturnValue(new Promise(resolve => (leave = resolve)));
    const stop = watchChatInbox('me-1', quiet());
    await flush();
    stop();
    watchChatInbox('me-1', quiet());
    await flush();
    expect(client.channel).toHaveBeenCalledTimes(1);
    leave('ok');
    await flush();
    expect(client.channel).toHaveBeenCalledTimes(2);
  });

  it('ignores a malformed payload', async () => {
    const client = fakeClient();
    const onRequest = vi.fn();
    watchChatInbox('me-1', {
      onListening: vi.fn(),
      onRequest,
      onResponse: vi.fn(),
      onCancel: vi.fn(),
      onSignal: vi.fn()
    });
    await flush();
    const channel = client.channels.at(0);
    if (!channel) throw new Error('the inbox channel was not created');
    channel.emit('chat_request', { nope: true });
    expect(onRequest).not.toHaveBeenCalled();
  });
});
