import { useEffect, useState } from 'react';
import { hasStoredSession, SESSION_STORAGE_KEY, SIGNED_IN_EVENT } from '../lib/accounts';

/** Fallback for browsers without requestIdleCallback (Safari). */
const IDLE_FALLBACK_MS = 2000;

/** The page has been idle once: a component shown later doesn't wait again. */
let wasIdle = false;

/**
 * True once someone may be signed in and the browser is idle after loading. A sign-in that
 * finishes later, here or in another tab, counts too.
 */
export function useSignedInWhenIdle(): boolean {
  const [hasSession, setHasSession] = useState(hasStoredSession);
  const [isReady, setIsReady] = useState(() => wasIdle && hasSession);

  useEffect(() => {
    if (hasSession) return;
    const onSignedIn = () => setHasSession(hasStoredSession());
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_STORAGE_KEY) onSignedIn();
    };
    window.addEventListener(SIGNED_IN_EVENT, onSignedIn);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(SIGNED_IN_EVENT, onSignedIn);
      window.removeEventListener('storage', onStorage);
    };
  }, [hasSession]);

  useEffect(() => {
    if (!hasSession) return;
    const onIdle = () => {
      wasIdle = true;
      setIsReady(true);
    };
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(onIdle);
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(onIdle, IDLE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [hasSession]);

  return isReady;
}
