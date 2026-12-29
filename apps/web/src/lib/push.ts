// Push messages of this browser. The database keeps the address that the browser gets here.
import { hasStoredSession } from './accounts';
import { detectBrowserKind } from './browserKind';

/**
 * `install`: on iPhone and iPad only apps on the Home Screen get them. `blocked`: the person has
 * refused notifications, and only the browser's settings can change that.
 */
export type PushSupport = 'ready' | 'install' | 'blocked' | 'unsupported';

export interface PushDevice {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** The person said no, or only closed the question: then the browser asks again next time. */
export class PushRefusedError extends Error {
  constructor() {
    super('Notifications are not allowed');
    this.name = 'PushRefusedError';
  }
}

/** The address that this browser last told the database, and for whom: "<person> <address>". */
export const PUSH_STORAGE_KEY = 'skyhood:push';

export function rememberPush(person: string, endpoint: string): void {
  try {
    localStorage.setItem(PUSH_STORAGE_KEY, `${person} ${endpoint}`);
  } catch {
    // Storage is blocked: then a new address is told only on the account page.
  }
}

/** Null: nothing is remembered. No person: remembered before the person was. */
function rememberedPush(): { person?: string; endpoint: string } | null {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(PUSH_STORAGE_KEY);
  } catch {
    // Storage is blocked: nothing was remembered either.
  }
  if (!stored) return null;
  const [person, endpoint] = stored.split(' ');
  return endpoint ? { person, endpoint } : { endpoint: stored };
}

/** Whether the warnings of this browser are someone else's: stopping them failed so far. */
export function isPushOfAnother(me: string): boolean {
  const person = rememberedPush()?.person;
  return person !== undefined && person !== me;
}

/** Undefined in builds that send no warnings. */
const serverKey = (): string | undefined => import.meta.env.VITE_VAPID_PUBLIC_KEY || undefined;

export const isPushEnabled = (): boolean => serverKey() !== undefined;

export function getPushSupport(isInstalled: boolean): PushSupport {
  const hasPush = 'serviceWorker' in navigator && 'PushManager' in window;
  if (hasPush && 'Notification' in window) {
    return Notification.permission === 'denied' ? 'blocked' : 'ready';
  }
  return detectBrowserKind().startsWith('ios') && !isInstalled ? 'install' : 'unsupported';
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  // Some browsers have service workers but no push messages.
  return (await registration?.pushManager?.getSubscription()) ?? null;
}

export async function currentPushEndpoint(): Promise<string | null> {
  return (await currentSubscription())?.endpoint ?? null;
}

function toDevice(subscription: PushSubscription): PushDevice {
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error('The subscription has no keys');
  return { endpoint, p256dh: keys.p256dh, auth: keys.auth };
}

/** This browser with its keys; null when it gets no warnings. */
export async function currentPushDevice(): Promise<PushDevice | null> {
  const subscription = await currentSubscription();
  return subscription && toDevice(subscription);
}

/** Asks for the permission if needed, so it has to be called right after a click. */
export async function subscribeToPush(): Promise<PushDevice> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new PushRefusedError();
  // `ready` never settles without a registration, as under `npm run dev`.
  if (!(await navigator.serviceWorker.getRegistration())) throw new Error('No service worker');
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: serverKey() };
  try {
    return toDevice(await pushManager.subscribe(options));
  } catch (error) {
    // Subscribed before with another key of ours.
    const old = await pushManager.getSubscription();
    if (!old) throw error;
    await old.unsubscribe();
    return toDevice(await pushManager.subscribe(options));
  }
}

/** Whether the database has an address of this browser that is out of date. Never asks anything. */
export async function hasPushMoved(): Promise<boolean> {
  const known = rememberedPush()?.endpoint;
  if (!known || !isPushEnabled() || getPushSupport(true) !== 'ready') return false;
  return Notification.permission === 'granted' && (await currentPushEndpoint()) !== known;
}

export async function unsubscribeFromPush(): Promise<void> {
  const subscription = await currentSubscription();
  if (subscription && !(await subscription.unsubscribe())) throw new Error('Still subscribed');
  // Only now: after a failure, dropLeftoverPush() tries again.
  try {
    localStorage.removeItem(PUSH_STORAGE_KEY);
  } catch {
    // Storage is blocked: nothing was remembered either.
  }
}

/**
 * A session can end by itself, without "Sign out". The next person in this browser must not get the
 * warnings of the last one. The session is looked up now: it may have started in another tab.
 */
export async function dropLeftoverPush(): Promise<void> {
  if (hasStoredSession() || !rememberedPush()) return;
  await unsubscribeFromPush();
}
