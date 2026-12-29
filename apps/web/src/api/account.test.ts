import {
  deleteAccount,
  loadAccount,
  onUserChange,
  signInWithGoogle,
  signOut,
  updateAvatar,
  updateProfile,
  updateVisibility
} from './account';
import { useLanguageStore } from '../store/languageStore';
import { getSupabase } from './supabase';

vi.mock('./supabase', () => ({ getSupabase: vi.fn() }));

const PROFILE = {
  username: 'sky_fan',
  display_name: 'Ann',
  avatar: 'wink-amber',
  visibility: 'friends'
};
const ACCESS = { status: 'active', suspended_until: null };
const SESSION = {
  access_token: 'token',
  user: { id: 'user-1', email: 'ann@example.com', created_at: '2020-01-01T00:00:00Z' }
};

type Answer = { data: unknown; error: { code?: string } | null; status: number };
const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });

/** Only the calls account.ts makes. Every query ends in maybeSingle(). */
function mockClient({
  session = SESSION as typeof SESSION | null,
  tables = {} as Record<string, Answer>,
  authError = null as { message: string; status?: number; name?: string } | null,
  initError = null as { message: string } | null
} = {}) {
  const answers: Record<string, Answer> = {
    profiles: ok(PROFILE),
    user_access: ok(ACCESS),
    ...tables
  };
  const update = vi.fn();
  const auth = {
    initialize: vi.fn(async () => ({ error: initError })),
    getSession: vi.fn(async () => ({ data: { session }, error: authError })),
    signInWithOAuth: vi.fn(async (_options: unknown) => ({ error: authError })),
    signOut: vi.fn(async (_options: unknown) => ({ error: authError })),
    onAuthStateChange: vi.fn()
  };
  const from = (table: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      update: (values: unknown) => {
        update(values);
        return query;
      },
      maybeSingle: async () => answers[table]
    };
    return query;
  };
  const client = { auth, from } as unknown as Awaited<ReturnType<typeof getSupabase>>;
  vi.mocked(getSupabase).mockResolvedValue(client);
  return { auth, update };
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('loading the account', () => {
  it('returns the profile and the email', async () => {
    mockClient();
    expect(await loadAccount()).toEqual({
      signedIn: true,
      id: 'user-1',
      email: 'ann@example.com',
      profile: PROFILE,
      access: ACCESS
    });
  });

  it('asks for the welcome email while the account is new, until the server has answered', async () => {
    const fetchMock = vi.fn(
      async (_url: string, _init: RequestInit) => new Response(null, { status: 204 })
    );
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 502 }));
    vi.stubGlobal('fetch', fetchMock);
    useLanguageStore.setState({ language: 'uk' });
    mockClient();
    await loadAccount();
    expect(fetchMock).not.toHaveBeenCalled();

    const user = { ...SESSION.user, created_at: new Date().toISOString() };
    mockClient({ session: { ...SESSION, user } });
    // A failure doesn't disturb the sign-in.
    expect(await loadAccount()).toMatchObject({ signedIn: true });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/account?language=uk');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token');

    // Offline, then a failure of the server, then done.
    for (let load = 0; load < 4; load += 1) await loadAccount();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('knows when nobody is signed in', async () => {
    mockClient({ session: null });
    expect(await loadAccount()).toEqual({ signedIn: false, signInFailed: false });
  });

  it('removes the answer from Google from the address and says when it was a refusal', async () => {
    window.history.replaceState(
      null,
      '',
      '/account?error=access_denied&error_code=x&keep=1#error=x'
    );
    mockClient({ session: null });
    expect(await loadAccount()).toEqual({ signedIn: false, signInFailed: true });
    expect(window.location.href).toMatch(/\/account\?keep=1$/);
  });

  it('says when the code from Google did not work', async () => {
    mockClient({ session: null, initError: { message: 'expired' } });
    expect(await loadAccount()).toEqual({ signedIn: false, signInFailed: true });
  });

  it('signs out when the account was deleted on another device', async () => {
    const { auth } = mockClient({ tables: { profiles: ok(null) } });
    expect(await loadAccount()).toEqual({ signedIn: false, signInFailed: false });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('fails with the status, so that only temporary failures are retried', async () => {
    mockClient({ tables: { user_access: { data: null, error: {}, status: 500 } } });
    await expect(loadAccount()).rejects.toMatchObject({ code: 'failed', status: 500 });
    mockClient({
      session: null,
      authError: { message: 'Failed to fetch', name: 'AuthRetryableFetchError' }
    });
    await expect(loadAccount()).rejects.toMatchObject({ code: 'failed', status: 0 });
  });

  it('is signed out when the refresh token is dead', async () => {
    mockClient({
      session: null,
      authError: { message: 'Invalid Refresh Token', status: 400, name: 'AuthApiError' }
    });
    await expect(loadAccount()).resolves.toEqual({ signedIn: false, signInFailed: false });
  });
});

describe('changing the account', () => {
  const values = { displayName: 'Ann', username: 'sky_fan', visibility: 'friends' } as const;

  it('saves the profile', async () => {
    const { update } = mockClient();
    expect(await updateProfile('user-1', values)).toEqual(PROFILE);
    // The avatar has its own save, so the form never overwrites it.
    expect(update).toHaveBeenCalledWith({
      username: PROFILE.username,
      display_name: PROFILE.display_name
    });
  });

  it('saves who sees the profile, and nothing else', async () => {
    const { update } = mockClient();
    expect(await updateVisibility('user-1', 'friends')).toEqual(PROFILE);
    expect(update).toHaveBeenCalledWith({ visibility: 'friends' });
  });

  it('saves the avatar, and null for initials', async () => {
    const { update } = mockClient();
    expect(await updateAvatar('user-1', 'wink-amber')).toEqual(PROFILE);
    expect(update).toHaveBeenCalledWith({ avatar: 'wink-amber' });
    await updateAvatar('user-1', null);
    expect(update).toHaveBeenLastCalledWith({ avatar: null });
  });

  it.each([
    ['usernameTaken', { data: null, error: { code: '23505' }, status: 409 }],
    [
      'usernameReserved',
      {
        data: null,
        error: {
          code: '23514',
          message: 'violates check constraint "profiles_username_not_reserved"'
        },
        status: 400
      }
    ],
    [
      'nameReserved',
      {
        data: null,
        error: {
          code: '23514',
          message: 'violates check constraint "profiles_display_name_not_reserved"'
        },
        status: 400
      }
    ],
    ['failed', { data: null, error: { code: '23514', message: 'another check' }, status: 400 }],
    ['failed', { data: null, error: { code: '42501' }, status: 403 }],
    ['notActive', ok(null)]
  ])('fails with %s', async (code, answer) => {
    mockClient({ tables: { profiles: answer } });
    await expect(updateProfile('user-1', values)).rejects.toMatchObject({ code });
  });

  it('signs in with a return to the account page, and out on this device only', async () => {
    const { auth } = mockClient();
    await signInWithGoogle();
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/account` }
    });
    await signInWithGoogle('/account/friends?add=ann');
    expect(auth.signInWithOAuth).toHaveBeenLastCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/account/friends?add=ann` }
    });
    // Through an address that Supabase allows; AppRoutes sends it on.
    await signInWithGoogle('/forum/1?x=1');
    expect(auth.signInWithOAuth).toHaveBeenLastCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/account/forum/1?x=1` }
    });
    // Supabase would refuse other addresses anyway.
    await signInWithGoogle('/news');
    expect(auth.signInWithOAuth).toHaveBeenLastCalledWith({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/account` }
    });
    await signOut();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });

    mockClient({ authError: { message: 'no', status: 500 } });
    await expect(signInWithGoogle()).rejects.toMatchObject({ status: 500 });
    await expect(signOut()).rejects.toMatchObject({ status: 500 });
  });

  it('deletes the account, then the session', async () => {
    const { auth } = mockClient();
    const fetchMock = vi.fn(
      async (_url: string, _init: RequestInit) => new Response(null, { status: 204 })
    );
    vi.stubGlobal('fetch', fetchMock);
    await deleteAccount('uk');
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/account?language=uk');
    expect(init?.method).toBe('DELETE');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer token');
    expect(auth.signOut).toHaveBeenCalled();
  });

  it('keeps the session when the deletion is not confirmed', async () => {
    const { auth } = mockClient();
    vi.stubGlobal('fetch', async () => new Response('<html>', { status: 200 }));
    await expect(deleteAccount('uk')).rejects.toMatchObject({ code: 'failed' });
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it.each([
    ['restricted', 403, 'notActive'],
    ['reported', 409, 'reported']
  ])('says why a %s account was kept', async (error, status, code) => {
    const { auth } = mockClient();
    vi.stubGlobal('fetch', async () => Response.json({ error }, { status }));
    await expect(deleteAccount('uk')).rejects.toMatchObject({ code, status });
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});

describe('a change of the user', () => {
  it('is announced until unsubscribed', async () => {
    const { auth } = mockClient();
    const unsubscribe = vi.fn();
    auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe } } });
    const callback = vi.fn();
    const stop = onUserChange(callback);
    await vi.waitFor(() => expect(auth.onAuthStateChange).toHaveBeenCalled());

    const emit = auth.onAuthStateChange.mock.calls[0]?.[0] as (
      event: string,
      session?: unknown
    ) => void;
    emit('TOKEN_REFRESHED');
    expect(callback).not.toHaveBeenCalled();
    emit('SIGNED_OUT');
    expect(callback).toHaveBeenLastCalledWith(null);
    emit('SIGNED_IN', { user: { id: 'user-2' } });
    expect(callback).toHaveBeenLastCalledWith('user-2');
    expect(callback).toHaveBeenCalledTimes(2);
    stop();
    expect(unsubscribe).toHaveBeenCalled();
  });
});
