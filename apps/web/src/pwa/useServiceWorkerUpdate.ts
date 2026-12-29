import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { reportError } from '../lib/monitoring';

const UPDATE_CHECK_MS = 60 * 60 * 1000;

export interface ServiceWorkerUpdate {
  updateAvailable: boolean;
  applyUpdate: () => void;
  dismiss: () => void;
}

/** Registers the service worker and reports when a new version is waiting. */
export function useServiceWorkerUpdate(): ServiceWorkerUpdate {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const update = useRef<ReturnType<typeof registerSW>>(undefined);

  // Not useRegisterSW: it registers while rendering, so again each time React starts a render over.
  useEffect(() => {
    update.current = registerSW({
      immediate: true,
      onNeedRefresh: () => setUpdateAvailable(true),
      onRegisteredSW(_url, registration) {
        if (!registration) return;
        // Long-lived tabs would otherwise only see a new deploy after a navigation.
        setInterval(() => {
          if (navigator.onLine) void registration.update();
        }, UPDATE_CHECK_MS);
      },
      onRegisterError(error: unknown) {
        reportError('Service worker registration failed', error);
      }
    });
  }, []);

  const applyUpdate = useCallback(() => void update.current?.(true), []);
  const dismiss = useCallback(() => setUpdateAvailable(false), []);
  return { updateAvailable, applyUpdate, dismiss };
}
