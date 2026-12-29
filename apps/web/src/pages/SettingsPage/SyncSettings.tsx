import { useId, type ReactElement } from 'react';
import { CARD, classNames } from '@skyhood/ui';
import { useMutation } from '@tanstack/react-query';
import { usePageT } from '../../i18n/pages';
import { reportError } from '../../lib/monitoring';
import { turnOffSync, turnOnSync } from '../../lib/sync';
import { MAX_FAVORITE_PLACES, usePlacesStore } from '../../store/placesStore';
import { useSyncStore } from '../../store/syncStore';
import { SwitchRow } from './SwitchRow';

interface SyncSettingsProps {
  me: string;
  /** While the account is restricted, the copy can only be deleted. */
  canTurnOn: boolean;
}

/** Sync of favorite cities and units (#73): off until the person turns it on, on each device. */
export function SyncSettings({ me, canTurnOn }: SyncSettingsProps): ReactElement {
  const text = usePageT().account;
  const titleId = useId();
  const isOn = useSyncStore(state => state.userId === me);
  const extra = usePlacesStore(state => state.favorites.length - MAX_FAVORITE_PLACES);
  const save = useMutation({
    mutationFn: (turnOn: boolean) => (turnOn ? turnOnSync(me) : turnOffSync(me))
  });
  const checked = save.isPending ? save.variables : isOn;

  return (
    <section aria-labelledby={titleId} className={classNames(CARD, 'grid gap-4 p-5 md:p-8')}>
      <h2 id={titleId} className="text-lg font-medium">
        {text.sync.title}
      </h2>
      <ul>
        <SwitchRow
          title={text.sync.agree}
          hint={text.sync.hint}
          checked={checked}
          disabled={!checked && !canTurnOn}
          onChange={turnOn => {
            if (save.isPending) return;
            save.mutate(turnOn, {
              onError: error => reportError('Failed to switch the sync of cities', error)
            });
          }}
        />
      </ul>
      {isOn && extra > 0 && (
        <p className="text-sm text-text-secondary">{text.sync.extra(extra, MAX_FAVORITE_PLACES)}</p>
      )}
      <p role="status" className="text-sm empty:sr-only">
        {save.isPending && text.saving}
        {save.isSuccess && text.saved}
        {save.isError && <span className="text-danger">{text.failed}</span>}
      </p>
    </section>
  );
}
