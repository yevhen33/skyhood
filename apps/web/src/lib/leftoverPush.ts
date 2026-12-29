// The part of push.ts that every page starts with.
import { hasStoredSession } from './accounts';

/** The address that this browser last told the database, and for whom: "<person> <address>". */
export const PUSH_STORAGE_KEY = 'skyhood:push';

export function storedPush(): string | null {
  try {
    return localStorage.getItem(PUSH_STORAGE_KEY);
  } catch {
    // Storage is blocked: nothing was remembered either.
    return null;
  }
}

/**
 * A session can end by itself, without "Sign out". The next person in this browser must not get the
 * warnings of the last one. The session is looked up now: it may have started in another tab.
 */
export async function dropLeftoverPush(): Promise<void> {
  if (hasStoredSession() || !storedPush()) return;
  const { unsubscribeFromPush } = await import('./push');
  // Someone may have signed in while it was loading: then the warnings can be theirs.
  if (!hasStoredSession()) await unsubscribeFromPush();
}
