import { SESSION_STORAGE_KEY } from './accounts';
import { dropLeftoverPush, PUSH_STORAGE_KEY } from './leftoverPush';
import {
  currentPushEndpoint,
  getPushSupport,
  hasPushMoved,
  isPushOfAnother,
  PushRefusedError,
  rememberPush,
  subscribeToPush,
  unsubscribeFromPush
} from './push';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const device = { endpoint: 'https://push.example/1', p256dh: 'key', auth: 'secret' };

function subscription() {
  return {
    endpoint: device.endpoint,
    toJSON: () => ({ endpoint: device.endpoint, keys: { p256dh: 'key', auth: 'secret' } }),
    unsubscribe: vi.fn().mockResolvedValue(true)
  };
}

function stubPush(permission: NotificationPermission = 'granted') {
  const pushManager = { subscribe: vi.fn(), getSubscription: vi.fn().mockResolvedValue(null) };
  const registration = { pushManager };
  vi.stubGlobal('PushManager', vi.fn());
  vi.stubGlobal('Notification', { permission, requestPermission: async () => permission });
  vi.stubGlobal('navigator', {
    userAgent: 'Chrome',
    maxTouchPoints: 0,
    serviceWorker: {
      getRegistration: async () => registration,
      ready: Promise.resolve(registration)
    }
  });
  return pushManager;
}

beforeEach(() => vi.stubEnv('VITE_VAPID_PUBLIC_KEY', 'public-key'));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('tells what the browser can do', () => {
  stubPush();
  expect(getPushSupport(false)).toBe('ready');
  stubPush('denied');
  expect(getPushSupport(false)).toBe('blocked');
  vi.unstubAllGlobals();
  expect(getPushSupport(false)).toBe('unsupported');
  vi.stubGlobal('navigator', { userAgent: IPHONE, maxTouchPoints: 5 });
  expect(getPushSupport(false)).toBe('install');
  expect(getPushSupport(true)).toBe('unsupported');
});

it('subscribes with our key', async () => {
  const pushManager = stubPush();
  pushManager.subscribe.mockResolvedValue(subscription());
  expect(await subscribeToPush()).toEqual(device);
  expect(pushManager.subscribe).toHaveBeenCalledWith({
    userVisibleOnly: true,
    applicationServerKey: 'public-key'
  });
});

it('says when notifications are refused', async () => {
  const pushManager = stubPush('denied');
  await expect(subscribeToPush()).rejects.toEqual(new PushRefusedError());
  expect(pushManager.subscribe).not.toHaveBeenCalled();
});

it('replaces a subscription made with another key', async () => {
  const pushManager = stubPush();
  const old = subscription();
  pushManager.getSubscription.mockResolvedValue(old);
  pushManager.subscribe
    .mockRejectedValueOnce(new Error('InvalidStateError'))
    .mockResolvedValue(subscription());
  expect(await subscribeToPush()).toEqual(device);
  expect(old.unsubscribe).toHaveBeenCalled();
});

it('notices a new address of the browser', async () => {
  const pushManager = stubPush();
  pushManager.getSubscription.mockResolvedValue(subscription());
  expect(await hasPushMoved()).toBe(false);
  rememberPush('ann', device.endpoint);
  expect(await hasPushMoved()).toBe(false);
  rememberPush('ann', 'https://push.example/old');
  expect(await hasPushMoved()).toBe(true);
  await unsubscribeFromPush();
  expect(await hasPushMoved()).toBe(false);
});

it('knows whose warnings this browser gets', async () => {
  expect(isPushOfAnother('ann')).toBe(false);
  rememberPush('ann', device.endpoint);
  expect(isPushOfAnother('ann')).toBe(false);
  expect(isPushOfAnother('bob')).toBe(true);
  // Stored by an older version: nobody loses their warnings over it.
  localStorage.setItem(PUSH_STORAGE_KEY, device.endpoint);
  expect(isPushOfAnother('bob')).toBe(false);
  stubPush().getSubscription.mockResolvedValue(subscription());
  expect(await hasPushMoved()).toBe(false);
  localStorage.clear();
});

it('has nothing to disconnect without a service worker', async () => {
  vi.stubGlobal('navigator', {});
  expect(await currentPushEndpoint()).toBeNull();
  await expect(unsubscribeFromPush()).resolves.toBeUndefined();
});

describe('warnings left by a session that ended by itself', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    rememberPush('ann', device.endpoint);
  });
  afterEach(() => localStorage.clear());

  it('stop, and are tried again after a failure', async () => {
    const old = subscription();
    old.unsubscribe.mockRejectedValueOnce(new Error('push service'));
    stubPush().getSubscription.mockResolvedValue(old);
    await expect(dropLeftoverPush()).rejects.toThrow('push service');
    expect(localStorage.getItem(PUSH_STORAGE_KEY)).toContain(device.endpoint);
    await dropLeftoverPush();
    expect(old.unsubscribe).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem(PUSH_STORAGE_KEY)).toBeNull();
    await dropLeftoverPush();
    expect(old.unsubscribe).toHaveBeenCalledTimes(2);
  });

  it('stay while someone is signed in, maybe since a moment ago in another tab', async () => {
    const current = subscription();
    stubPush().getSubscription.mockResolvedValue(current);
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    await dropLeftoverPush();
    expect(current.unsubscribe).not.toHaveBeenCalled();
  });
});
