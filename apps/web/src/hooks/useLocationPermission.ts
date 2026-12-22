import { useEffect, useRef, useState } from 'react';
import { queryLocationPermission } from '../lib/geolocation';

/**
 * The browser's geolocation permission: undefined until it is known, 'unknown' if the browser can't
 * tell. Calls `onAllowed` when it changes to "granted" (e.g. the user re-enables it from the
 * browser's site settings).
 */
export function useLocationPermission(
  onAllowed: () => void
): PermissionState | 'unknown' | undefined {
  const [state, setState] = useState<PermissionState | 'unknown'>();
  const callbackRef = useRef(onAllowed);
  useEffect(() => {
    callbackRef.current = onAllowed;
  });

  useEffect(() => {
    let status: PermissionStatus | undefined;
    let cancelled = false;
    const handleChange = () => {
      setState(status?.state);
      if (status?.state === 'granted') callbackRef.current();
    };

    void queryLocationPermission().then(result => {
      if (cancelled) return;
      if (!result) {
        setState('unknown');
        return;
      }
      status = result;
      setState(status.state);
      status.addEventListener('change', handleChange);
    });

    return () => {
      cancelled = true;
      status?.removeEventListener('change', handleChange);
    };
  }, []);

  return state;
}
