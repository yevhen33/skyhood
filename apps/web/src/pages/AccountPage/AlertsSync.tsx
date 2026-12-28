import { useSaveAlerts, useSyncAlerts } from '../../hooks/useAlerts';

interface AlertsSyncProps {
  me: string;
}

/** The header leads to the profile, not to the settings: the warnings are brought up to date here. */
export function AlertsSync({ me }: AlertsSyncProps): null {
  useSyncAlerts(me, true, useSaveAlerts(me));
  return null;
}
