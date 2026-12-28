import { getSupabase, openConnection } from './supabase';
import {
  loadOwnPresence,
  loadPresenceFriends,
  savePresence,
  trackPresence,
  watchPresence
} from './presence';

vi.mock('./supabase', () => ({ getSupabase: vi.fn(), openConnection: vi.fn() }));

type Status = 'SUBSCRIBED' | 'CHANNEL_ERROR';

/** A channel of supabase-js, reduced to what presence uses. */
function fakeChannel(topic: string, options: unknown) {
  let onStatus: (status: Status) => void = () => {};
  let onSync: () => void = () => {};
  const channel = {
    topic,
    options,
    state: {} as Record<string, unknown[]>,
    subscribe: vi.fn((callback: (status: Status) => void) => {
      onStatus = callback;
      return channel;
    }),
    on: vi.fn((_type: string, _filter: unknown, callback: () => void) => {
      onSync = callback;
      return channel;
    }),
    track: vi.fn(() => Promise.resolve('ok')),
    presenceState: () => channel.state,
    joined: () => onStatus('SUBSCRIBED'),
    failed: () => onStatus('CHANNEL_ERROR'),
    sync: (state: Record<string, unknown[]>) => {
      channel.state = state;
      onSync();
    }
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
    removeChannel: vi.fn((_channel: unknown) => Promise.resolve('ok')),
    removeAllChannels: vi.fn(() => Promise.resolve([])),
    realtime: { disconnect: vi.fn() },
    rpc: vi.fn(),
    from: vi.fn()
  };
  return client;
}

function mainClient() {
  const client = fakeClient();
  vi.mocked(getSupabase).mockResolvedValue(client as never);
  return client;
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('presence', () => {
  it('tracks an empty payload on the user’s own private channel, and leaves on stop', async () => {
    const client = mainClient();
    const stop = trackPresence('me', 'presence:me:3');
    await flush();
    const [channel] = client.channels;
    expect(channel?.topic).toBe('presence:me:3');
    expect(channel?.options).toEqual({ config: { private: true, presence: { key: 'me' } } });
    expect(channel?.track).not.toHaveBeenCalled();
    // Without a presence listener before subscribe(), Realtime would join it as broadcast.
    expect(channel?.on.mock.invocationCallOrder[0]).toBeLessThan(
      channel?.subscribe.mock.invocationCallOrder[0] ?? 0
    );
    channel?.joined();
    expect(channel?.track).toHaveBeenCalledWith({});
    stop();
    expect(client.removeChannel).toHaveBeenCalledWith(channel);
  });

  it('joins nothing when stopped before supabase-js loads', async () => {
    const client = mainClient();
    trackPresence('me', 'presence:me:0')();
    await flush();
    expect(client.channel).not.toHaveBeenCalled();
  });

  it('reports which friends are online, only when that changes', async () => {
    const client = mainClient();
    const onChange = vi.fn();
    const { update, stop } = watchPresence(onChange);
    update([
      { id: 'ann', topic: 'presence:ann:0' },
      { id: 'bob', topic: 'presence:bob:2' }
    ]);
    await flush();
    const [ann, bob] = client.channels;
    expect(ann?.topic).toBe('presence:ann:0');
    expect(bob?.topic).toBe('presence:bob:2');
    expect(ann?.track).not.toHaveBeenCalled();

    ann?.sync({ ann: [{}] });
    expect(onChange).toHaveBeenLastCalledWith(new Set(['ann']));
    bob?.sync({ bob: [{}] });
    expect(onChange).toHaveBeenLastCalledWith(new Set(['ann', 'bob']));
    ann?.sync({ ann: [{}] });
    expect(onChange).toHaveBeenCalledTimes(2);
    ann?.sync({});
    expect(onChange).toHaveBeenLastCalledWith(new Set(['bob']));
    // Someone else in the state of a channel does not make its owner online.
    ann?.sync({ intruder: [{}] });
    expect(onChange).toHaveBeenCalledTimes(3);

    stop();
    expect(client.removeChannel).toHaveBeenCalledTimes(2);
  });

  it('joins again only after the old channels have left', async () => {
    const client = mainClient();
    let left: (value: string) => void = () => {};
    client.removeChannel.mockReturnValueOnce(new Promise(resolve => (left = resolve)));
    const friends = [{ id: 'ann', topic: 'presence:ann:0' }];
    const { update, stop } = watchPresence(() => {});
    update(friends);
    await flush();
    stop();
    watchPresence(() => {}).update(friends);
    await flush();
    // supabase-js would hand back the leaving channel for the same topic.
    expect(client.channel).toHaveBeenCalledTimes(1);
    left('ok');
    await flush();
    expect(client.channel).toHaveBeenCalledTimes(2);
  });

  it('spreads many friends over connections, and joins them step by step', async () => {
    vi.useFakeTimers();
    const main = mainClient();
    const extras = [fakeClient(), fakeClient()];
    for (const extra of extras) vi.mocked(openConnection).mockResolvedValueOnce(extra as never);
    const friends = Array.from({ length: 200 }, (_, index) => ({
      id: `f${index}`,
      topic: `presence:f${index}:0`
    }));
    const onChange = vi.fn();
    const { update, stop } = watchPresence(onChange);
    update(friends);
    const counts = () => [main, ...extras].map(client => client.channels.length);
    const passSeconds = async (seconds: number) => {
      for (let second = 0; second < seconds; second++) {
        for (const { channels } of [main, ...extras]) channels.forEach(channel => channel.joined());
        await vi.advanceTimersByTimeAsync(1000);
      }
    };
    await vi.advanceTimersByTimeAsync(0);
    // Not all at once: the whole project may join 100 channels a second.
    expect(counts()).toEqual([30, 0, 0]);
    await passSeconds(3);
    expect(counts()).toEqual([90, 30, 0]);
    await passSeconds(3);
    expect(counts()).toEqual([90, 100, 10]);
    const topics = [main, ...extras].flatMap(client => client.channels.map(({ topic }) => topic));
    expect(new Set(topics).size).toBe(200);

    main.channels[0]?.sync({ f0: [{}] });
    extras[1]?.channels[9]?.sync({ f199: [{}] });
    expect(onChange).toHaveBeenLastCalledWith(new Set(['f0', 'f199']));

    stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(main.removeChannel).toHaveBeenCalledTimes(90);
    for (const extra of extras) expect(extra.realtime.disconnect).toHaveBeenCalledTimes(1);
    // The rest of the app still uses the main one.
    expect(main.realtime.disconnect).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('joins lost channels again step by step, and leaves refused ones to supabase-js', async () => {
    vi.useFakeTimers();
    const client = mainClient();
    const onChange = vi.fn();
    const friends = Array.from({ length: 40 }, (_, index) => ({
      id: `f${index}`,
      topic: `t${index}`
    }));
    const { update, stop } = watchPresence(onChange);
    update(friends);
    await vi.advanceTimersByTimeAsync(2000);
    // No answer yet, so there is maybe no connection: the rest waits.
    expect(client.channels).toHaveLength(30);
    client.channels[0]?.failed();
    client.channels.slice(1).forEach(channel => channel.joined());
    await vi.advanceTimersByTimeAsync(1000);
    expect(client.channels).toHaveLength(40);
    client.channels.slice(30).forEach(channel => channel.joined());
    client.channels[1]?.sync({ f1: [{}] });
    expect(client.removeChannel).not.toHaveBeenCalled();

    // The connection is lost.
    client.channels.slice().forEach(channel => channel.failed());
    expect(client.removeChannel).toHaveBeenCalledTimes(39);
    await vi.advanceTimersByTimeAsync(1000);
    expect(client.channels).toHaveLength(70);
    client.channels.slice(40).forEach(channel => channel.joined());
    await vi.advanceTimersByTimeAsync(1000);
    expect(client.channels).toHaveLength(79);
    // Known statuses stay in the meantime.
    expect(onChange).toHaveBeenCalledTimes(1);

    stop();
    client.channels[78]?.failed();
    await vi.advanceTimersByTimeAsync(5000);
    expect(client.channels).toHaveLength(79);
    vi.useRealTimers();
  });

  it('changes only the channels that differ, and keeps what it knows', async () => {
    vi.useFakeTimers();
    const client = mainClient();
    const onChange = vi.fn();
    const { update, stop } = watchPresence(onChange);
    update([
      { id: 'ann', topic: 'ann:0' },
      { id: 'bob', topic: 'bob:0' },
      { id: 'cat', topic: 'cat:0' }
    ]);
    await vi.advanceTimersByTimeAsync(0);
    const [ann, bob, cat] = client.channels;
    client.channels.forEach(channel => channel.joined());
    ann?.sync({ ann: [{}] });
    bob?.sync({ bob: [{}] });
    cat?.sync({ cat: [{}] });

    // Bob has moved to a new channel, and Cat is no friend any more.
    update([
      { id: 'ann', topic: 'ann:0' },
      { id: 'bob', topic: 'bob:1' }
    ]);
    expect(onChange).toHaveBeenLastCalledWith(new Set(['ann', 'bob']));
    expect(client.removeChannel.mock.calls).toEqual([[bob], [cat]]);
    // What an old channel still says doesn't count.
    bob?.sync({});
    expect(onChange).toHaveBeenCalledTimes(4);
    await vi.advanceTimersByTimeAsync(1000);
    expect(client.channels.map(({ topic }) => topic)).toEqual(['ann:0', 'bob:0', 'cat:0', 'bob:1']);
    client.channels[3]?.sync({});
    expect(onChange).toHaveBeenLastCalledWith(new Set(['ann']));
    stop();
    vi.useRealTimers();
  });

  it('stops joining when it is stopped halfway', async () => {
    vi.useFakeTimers();
    const main = mainClient();
    const friends = Array.from({ length: 60 }, (_, index) => ({
      id: `f${index}`,
      topic: `t${index}`
    }));
    const { update, stop } = watchPresence(() => {});
    update(friends);
    await vi.advanceTimersByTimeAsync(0);
    stop();
    await vi.advanceTimersByTimeAsync(3000);
    expect(main.channels).toHaveLength(30);
    expect(main.removeChannel).toHaveBeenCalledTimes(30);
    vi.useRealTimers();
  });

  it('sends the chosen friends, also while the status is hidden', async () => {
    const client = mainClient();
    client.rpc.mockResolvedValue({ data: null, error: null, status: 204 });
    await savePresence({ setting: 'friends', onlyChosen: false, chosen: ['ann'] });
    expect(client.rpc).toHaveBeenLastCalledWith('set_presence', {
      visibility: 'friends',
      chosen: [],
      only_chosen: false
    });
    await savePresence({ setting: 'chosen', onlyChosen: true, chosen: ['ann'] });
    expect(client.rpc).toHaveBeenLastCalledWith('set_presence', {
      visibility: 'chosen',
      chosen: ['ann'],
      only_chosen: true
    });
    await savePresence({ setting: 'nobody', onlyChosen: true, chosen: ['ann'] });
    expect(client.rpc).toHaveBeenLastCalledWith('set_presence', {
      visibility: 'nobody',
      chosen: ['ann'],
      only_chosen: true
    });
  });

  it.each([
    ['remembers that only chosen friends see the status', { presence_only_chosen: true }, [], true],
    ['or all friends', { presence_only_chosen: false }, [], false],
    ['and goes by the list with an older database', {}, [{ friend_id: 'ann' }], true]
  ])('%s', async (_name, profile, chosen, onlyChosen) => {
    const client = mainClient();
    client.rpc.mockResolvedValue({
      data: [{ presence: 'nobody', topic: 'presence:me:1' }],
      error: null,
      status: 200
    });
    client.from.mockImplementation((table: string) => ({
      select: () => ({
        eq: async () => ({
          data: table === 'profiles' ? [profile] : chosen,
          error: null,
          status: 200
        })
      })
    }));
    expect(await loadOwnPresence('me')).toMatchObject({ setting: 'nobody', onlyChosen });
  });

  it('loads the friends it may watch, and fails loudly on an error', async () => {
    const client = mainClient();
    const ann = { id: 'ann', topic: 'presence:ann:1' };
    client.rpc.mockResolvedValueOnce({ data: [ann], error: null, status: 200 });
    await expect(loadPresenceFriends()).resolves.toEqual([ann]);
    client.rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' }, status: 500 });
    await expect(loadPresenceFriends()).rejects.toThrow('x');
  });
});
