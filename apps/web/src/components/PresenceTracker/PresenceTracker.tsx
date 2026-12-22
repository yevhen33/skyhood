import { useEffect, useState } from 'react';
import { trackPresence, watchSignedInUser } from '../../api/presence';
import { useOwnPresence, usePageActive } from '../../hooks/usePresence';

/**
 * Marks a signed-in user online on every page while the tab is in use, unless they hide their
 * status. Loaded lazily by the layout, only when a session is stored, so the weather never waits.
 */
export default function PresenceTracker(): null {
  const [me, setMe] = useState<string | null>(null);
  useEffect(() => watchSignedInUser(setMe), []);
  const own = useOwnPresence(me);
  const isActive = usePageActive();
  const topic = own.data && own.data.setting !== 'nobody' ? own.data.topic : null;

  useEffect(() => {
    if (me === null || topic === null || !isActive) return;
    return trackPresence(me, topic);
  }, [me, topic, isActive]);

  return null;
}
