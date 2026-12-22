import { useId, useState, type FormEvent, type ReactElement } from 'react';
import { Button, CARD, Checkbox, classNames, RadioPills } from '@skyhood/ui';
import type { SignedIn } from '../../api/account';
import { PRESENCE_SETTINGS, type PresenceChoice, type PresenceSetting } from '../../api/presence';
import { useConnections } from '../../hooks/usePeople';
import { useOwnPresence, useSavePresence } from '../../hooks/usePresence';
import { usePageT } from '../../i18n/pages';
import { reportError } from '../../lib/monitoring';
import { personName } from '../../lib/peopleSchema';

const isSetting = (value: string): value is PresenceSetting =>
  (PRESENCE_SETTINGS as readonly string[]).includes(value);

interface PresenceFormProps {
  me: string;
  saved: PresenceChoice;
}

function PresenceForm({ me, saved }: PresenceFormProps): ReactElement {
  const text = usePageT().account;
  const titleId = useId();
  const [setting, setSetting] = useState(saved.setting);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(saved.chosen));
  const connections = useConnections(me);
  const friends = (connections.data ?? []).filter(person => person.relation === 'friend');
  const save = useSavePresence();
  // Another choice since then isn't saved yet.
  const isSaved =
    save.isSuccess &&
    save.variables.setting === setting &&
    save.variables.chosen.length === chosen.size &&
    save.variables.chosen.every(friend => chosen.has(friend));

  const toggle = (friend: string, isChosen: boolean) => {
    const next = new Set(chosen);
    if (isChosen) next.add(friend);
    else next.delete(friend);
    setChosen(next);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      { setting, chosen: [...chosen] },
      { onError: error => reportError('Failed to save the online status setting', error) }
    );
  };

  return (
    <section aria-labelledby={titleId} className={classNames(CARD, 'grid gap-4 p-5 md:p-8')}>
      <h2 id={titleId} className="text-lg font-medium">
        {text.presence.title}
      </h2>
      <form aria-labelledby={titleId} className="grid gap-6" onSubmit={onSubmit} noValidate>
        <div className="grid gap-3">
          <RadioPills
            label={text.presence.label}
            defaultValue={saved.setting}
            options={PRESENCE_SETTINGS.map(value => ({
              value,
              label: text.presence.options[value]
            }))}
            inputProps={{
              name: 'presence',
              onChange: event => {
                if (isSetting(event.target.value)) setSetting(event.target.value);
              }
            }}
          />
          <p className="text-sm text-text-secondary">{text.presence.hint}</p>
        </div>
        {setting === 'chosen' && (
          <fieldset className="grid gap-3">
            <legend className="mb-3 text-sm font-medium">{text.presence.chosenLabel}</legend>
            {friends.length === 0 ? (
              <p className="text-sm text-text-secondary">{text.presence.noFriends}</p>
            ) : (
              friends.map(friend => (
                <Checkbox
                  key={friend.id}
                  label={personName(friend)}
                  checked={chosen.has(friend.id)}
                  onChange={event => toggle(friend.id, event.target.checked)}
                />
              ))
            )}
          </fieldset>
        )}
        <div className="grid">
          <Button
            type="submit"
            disabled={save.isPending}
            className="justify-self-stretch sm:justify-self-start">
            {text.save}
          </Button>
          {/* Always mounted, so that the change is announced. */}
          <p role="status" className="text-sm not-empty:mt-4">
            {save.isPending && text.saving}
            {isSaved && text.saved}
            {save.isError && <span className="text-danger">{text.failed}</span>}
          </p>
        </div>
      </form>
    </section>
  );
}

/** Who sees that the user is online (#143). Nothing about past activity exists to show. */
export function PresenceSettings({ account }: { account: SignedIn }): ReactElement | null {
  const own = useOwnPresence(account.id);
  // Until it loads, or if it can't, the card waits: the rest of the account works without it.
  if (!own.data) return null;
  return <PresenceForm me={account.id} saved={own.data} />;
}
