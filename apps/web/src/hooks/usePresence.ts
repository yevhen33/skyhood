import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  loadOwnPresence,
  loadPresenceFriends,
  savePresence,
  watchPresence,
  type OwnPresence,
  type PresenceChoice,
  type PresenceWatch
} from '../api/presence';
import { useOnlineStatus } from './useOnlineStatus';
import { PEOPLE_QUERY_KEY } from './usePeople';

// Under the people key: signing out forgets them, and a change of friends refreshes them.
const PRESENCE_QUERY_KEY = [...PEOPLE_QUERY_KEY, 'presence'];
const ownPresenceKey = (me: string) => [...PRESENCE_QUERY_KEY, 'own', me];
const presenceFriendsKey = (me: string) => [...PRESENCE_QUERY_KEY, 'friends', me];

/** A tab in the background this long stops counting as online, to spare the battery. */
export const BACKGROUND_GRACE_MS = 60_000;

/**
 * How often the setting and the friends' channels are read again: a change made on another device,
 * or by a friend, moves the channels, and the old ones go quiet.
 */
export const PRESENCE_REFRESH_MS = 60_000;

/** False once the page has been hidden for `graceMs`; true again as soon as it's back. */
export function usePageActive(graceMs = BACKGROUND_GRACE_MS): boolean {
  const [isActive, setIsActive] = useState(() => document.visibilityState === 'visible');
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onChange = () => {
      clearTimeout(timer);
      if (document.visibilityState === 'visible') setIsActive(true);
      else timer = setTimeout(() => setIsActive(false), graceMs);
    };
    document.addEventListener('visibilitychange', onChange);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onChange);
    };
  }, [graceMs]);
  return isActive;
}

export function useOwnPresence(me: string | null) {
  return useQuery({
    queryKey: ownPresenceKey(me ?? ''),
    queryFn: () => loadOwnPresence(me ?? ''),
    enabled: me !== null,
    refetchInterval: PRESENCE_REFRESH_MS,
    refetchOnWindowFocus: true
  });
}

export function useSavePresence(me: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (presence: PresenceChoice) => savePresence(presence),
    onSuccess: (_result, presence) => {
      queryClient.setQueryData<OwnPresence>(
        ownPresenceKey(me),
        own => own && { ...own, ...presence }
      );
      // The tracker moves to its new channel, or stops, and the friends hidden now go quiet: seeing
      // goes both ways. People who are no friends any more were left out of the choice.
      return queryClient.invalidateQueries({ queryKey: PRESENCE_QUERY_KEY });
    }
  });
}

/** The friends online now, among those whose status the user may see. */
export function useOnlineFriends(me: string): ReadonlySet<string> {
  // Without a network everything would join again in one go once it is back.
  const isPageActive = usePageActive();
  const isActive = useOnlineStatus() && isPageActive;
  const friends = useQuery({
    queryKey: presenceFriendsKey(me),
    queryFn: loadPresenceFriends,
    refetchInterval: PRESENCE_REFRESH_MS,
    refetchOnWindowFocus: true
  });
  const [online, setOnline] = useState<ReadonlySet<string>>(() => new Set());
  // The same array while nothing changed (structural sharing).
  const channels = friends.data;
  const watchRef = useRef<PresenceWatch | null>(null);

  useEffect(() => {
    if (!isActive) return;
    const watch = watchPresence(setOnline);
    watchRef.current = watch;
    return () => {
      watchRef.current = null;
      watch.stop();
      setOnline(new Set());
    };
  }, [isActive]);
  // After the effect above, which starts the watch.
  useEffect(() => {
    if (channels) watchRef.current?.update(channels);
  }, [channels, isActive]);

  return online;
}
