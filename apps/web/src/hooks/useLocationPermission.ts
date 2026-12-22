import { useEffect, useRef, useState } from 'react';
import { queryLocationPermission } from '../lib/geolocation';

/**
 * The browser's geolocation permission while `active` is true; undefined when it can't be known.
 * Calls `onAllowed` when it changes to "granted" (e.g. the user re-enables it from the browser's
 * site settings).
 */
export function useLocationPermission(
  active: boolean,
  onAllowed: () => void
): PermissionState | undefined {
  const [state, setState] = useState<PermissionState>();
  const callbackRef = useRef(onAllowed);
  useEffect(() => {
    callbackRef.current = onAllowed;
  });

  useEffect(() => {
    if (!active) return;

    let status: PermissionStatus | undefined;
    let cancelled = false;
    const handleChange = () => {
      setState(status?.state);
      if (status?.state === 'granted') callbackRef.current();
    };

    void queryLocationPermission().then(result => {
      if (cancelled || !result) return;
      status = result;
      setState(status.state);
      status.addEventListener('change', handleChange);
    });

    return () => {
      cancelled = true;
      status?.removeEventListener('change', handleChange);
    };
  }, [active]);

  return state;
}
