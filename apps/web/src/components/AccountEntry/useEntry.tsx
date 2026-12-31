import { useState, type ReactElement } from 'react';
import { useSignedInWhenIdle } from '../../hooks/useSignedInWhenIdle';
import { hasStoredSession } from '../../lib/accounts';
import { EntryLoader } from './EntryLoader';

export interface EntryProfile {
  name: string;
  /** What the link is called, with the initials that are seen on it. */
  label: string;
  /** The avatar, ready to show: its drawings come with the profile, so guests don't load them. */
  picture: ReactElement;
}

interface Entry {
  /** Null for guests, undefined while a stored session has no profile yet, or it can't be loaded. */
  profile: EntryProfile | null | undefined;
  /** Goes next to the link, so that the link itself is never replaced and keeps the focus. */
  loader: ReactElement | null;
}

/** Who is signed in, for the links to the account. */
export function useEntry(): Entry {
  const isReady = useSignedInWhenIdle();
  const [profile, setProfile] = useState<EntryProfile | null>();
  return {
    profile: profile === undefined && !hasStoredSession() ? null : profile,
    loader: isReady ? <EntryLoader onChange={setProfile} /> : null
  };
}
