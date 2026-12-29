import { useId, type ReactElement } from 'react';
import { Button, CARD, classNames } from '@skyhood/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loadAccountCopy } from '../../api/sync';
import { PEOPLE_QUERY_KEY } from '../../hooks/usePeople';
import { usePageT } from '../../i18n/pages';
import { reportError } from '../../lib/monitoring';
import { turnOffSync, turnOnSync } from '../../lib/sync';
import { MAX_FAVORITE_PLACES, usePlacesStore } from '../../store/placesStore';
import { useSyncStatus, useSyncStore } from '../../store/syncStore';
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
  const isRefused = useSyncStatus(state => state.isRefused);
  const extra = usePlacesStore(state => state.favorites.length - MAX_FAVORITE_PLACES);
  const queryClient = useQueryClient();
  // Under the people key: signing out forgets it.
  const copyKey = [...PEOPLE_QUERY_KEY, 'sync', me];
  const hasCopy = useQuery({
    queryKey: copyKey,
    queryFn: async () => (await loadAccountCopy(me)) !== null
  });
  const save = useMutation({
    mutationFn: (turnOn: boolean) => (turnOn ? turnOnSync(me) : turnOffSync(me)),
    // Also after a failure: the answer may have been lost, not the change.
    onSettled: () => queryClient.invalidateQueries({ queryKey: copyKey })
  });
  const change = (turnOn: boolean): void => {
    if (save.isPending) return;
    save.mutate(turnOn, {
      onError: error => reportError('Failed to switch the sync of cities', error)
    });
  };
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
          onChange={change}
        />
      </ul>
      {/* From another device. Without this, someone who can't turn the sync on couldn't delete it. */}
      {!checked && !save.isPending && hasCopy.data && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-text-secondary">{text.sync.copy}</p>
          <Button variant="text" onClick={() => change(false)}>
            {text.sync.deleteCopy}
          </Button>
        </div>
      )}
      {isOn && extra > 0 && (
        <p className="text-sm text-text-secondary">{text.sync.extra(extra, MAX_FAVORITE_PLACES)}</p>
      )}
      <p role="status" className="text-sm empty:sr-only">
        {save.isPending && text.saving}
        {save.isSuccess && !(isOn && isRefused) && text.saved}
        {(save.isError || (isOn && isRefused && !save.isPending)) && (
          <span className="text-danger">{text.failed}</span>
        )}
      </p>
    </section>
  );
}
