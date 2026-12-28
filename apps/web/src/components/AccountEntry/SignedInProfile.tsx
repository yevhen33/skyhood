import { useEffect } from 'react';
import { useAccount } from '../../hooks/useAccount';
import { useKeepPushAddress } from '../../hooks/useAlerts';
import type { EntryProfile } from './AccountEntry';

interface SignedInProfileProps {
  /** Null: the stored session has ended. */
  onChange: (profile: EntryProfile | null) => void;
}

/** Shows nothing itself. Loaded lazily, only when a session is stored: it brings supabase-js. */
export default function SignedInProfile({ onChange }: SignedInProfileProps): null {
  const { data } = useAccount();
  useKeepPushAddress(data?.signedIn ? data.id : null);
  useEffect(() => {
    if (!data) return;
    if (!data.signedIn) {
      onChange(null);
      return;
    }
    const { avatar, display_name, username } = data.profile;
    onChange({ avatar, name: display_name ?? username ?? data.email });
  }, [data, onChange]);
  return null;
}
