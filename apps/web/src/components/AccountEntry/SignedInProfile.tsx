import type { ReactElement, ReactNode } from 'react';
import { useAccount } from '../../hooks/useAccount';
import type { EntryProfile } from './AccountEntry';

interface SignedInProfileProps {
  children: (profile: EntryProfile | null) => ReactNode;
}

/** Loaded lazily, only when a session is stored: it brings supabase-js. */
export default function SignedInProfile({ children }: SignedInProfileProps): ReactElement {
  const { data } = useAccount();
  if (!data?.signedIn) return <>{children(null)}</>;
  const { avatar, display_name, username } = data.profile;
  return <>{children({ avatar, name: display_name ?? username ?? data.email })}</>;
}
