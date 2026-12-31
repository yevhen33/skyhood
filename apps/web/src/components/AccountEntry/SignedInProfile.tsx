import { useEffect } from 'react';
import { Avatar, labelWithInitials } from '@skyhood/ui';
import { useAccount } from '../../hooks/useAccount';
import { useKeepPushAddress } from '../../hooks/useAlerts';
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { useT } from '../../i18n';
import type { EntryProfile } from './useEntry';

export interface SignedInProfileProps {
  /** Null: the stored session has ended. */
  onChange: (profile: EntryProfile | null) => void;
}

/** Shows nothing itself. Loaded lazily, only when a session is stored: it brings supabase-js. */
export default function SignedInProfile({ onChange }: SignedInProfileProps): null {
  const { data } = useAccount();
  const t = useT().accountEntry;
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  useKeepPushAddress(data?.signedIn ? data.id : null);
  useEffect(() => {
    if (!data) return;
    if (!data.signedIn) {
      onChange(null);
      return;
    }
    const { avatar, display_name, username } = data.profile;
    const name = display_name ?? username ?? data.email;
    onChange({
      name,
      label: labelWithInitials(t.open(name), { avatar, name }),
      picture: <Avatar value={avatar} name={name} size={isDesktop ? 'md' : 'sm'} />
    });
  }, [data, isDesktop, onChange, t]);
  return null;
}
