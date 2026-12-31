vi.mock('./supabase', () => ({
  getSupabase: () =>
    Promise.resolve({
      auth: { getSession: () => Promise.resolve({ data: { session: { access_token: 'token' } } }) }
    })
}));

const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }];

describe('iceServers', () => {
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the STUN fallback before anything has loaded', async () => {
    const { currentIceServers } = await import('./iceServers');
    expect(currentIceServers()).toEqual(STUN);
  });

  it('loads and caches the servers from the endpoint', async () => {
    const servers = [...STUN, { urls: ['turn:relay.example'], username: 'u', credential: 'c' }];
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({ ok: true, json: () => Promise.resolve({ iceServers: servers }) })
      )
    );
    const { loadIceServers, currentIceServers, hasRelay } = await import('./iceServers');
    expect(hasRelay()).toBe(false);
    await loadIceServers();
    expect(hasRelay()).toBe(true);
    expect(currentIceServers()).toEqual(servers);
    expect(fetch).toHaveBeenCalledWith('/api/turn-credentials', {
      headers: { Authorization: 'Bearer token' }
    });
  });

  it('keeps the STUN fallback when the fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false }))
    );
    const { loadIceServers, currentIceServers } = await import('./iceServers');
    await loadIceServers();
    expect(currentIceServers()).toEqual(STUN);
  });
});
