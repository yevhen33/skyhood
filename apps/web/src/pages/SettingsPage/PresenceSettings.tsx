import { useId, useState, type FormEvent, type ReactElement } from 'react';
import { Button, CARD, classNames } from '@skyhood/ui';
import type { SignedIn } from '../../api/account';
import type { OwnPresence, PresenceChoice } from '../../api/presence';
import { ShortList } from '../../components/ShortList/ShortList';
import { useConnections } from '../../hooks/usePeople';
import { useOwnPresence, useSavePresence } from '../../hooks/usePresence';
import { useLanguage } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { reportError } from '../../lib/monitoring';
import { sortPeople } from '../../lib/peopleList';
import { personName } from '../../lib/peopleSchema';
import { SwitchRow } from './SwitchRow';

/** The list of friends counts only when it is used. */
const isSameChoice = (one: PresenceChoice, two: PresenceChoice): boolean =>
  one.setting === two.setting &&
  one.onlyChosen === two.onlyChosen &&
  (one.setting === 'friends' ||
    (one.chosen.length === two.chosen.length &&
      one.chosen.every(friend => two.chosen.includes(friend))));

/** Anyone who isn't a friend any more is left out when saving. */
const isStored = (choice: PresenceChoice, saved: PresenceChoice): boolean =>
  isSameChoice({ ...choice, chosen: saved.chosen }, saved) &&
  saved.chosen.every(friend => choice.chosen.includes(friend));

interface PresenceDraft {
  isShown: boolean;
  /** Kept while the status is hidden: showing it again must not show it to more people. */
  onlyChosen: boolean;
  chosen: string[];
}

const toDraft = ({ setting, onlyChosen, chosen }: OwnPresence): PresenceDraft => ({
  isShown: setting !== 'nobody',
  onlyChosen,
  chosen
});

interface PresenceFormProps {
  me: string;
  saved: OwnPresence;
}

function PresenceForm({ me, saved }: PresenceFormProps): ReactElement {
  const text = usePageT().account;
  const language = useLanguage();
  const titleId = useId();
  // Only what is being changed here: otherwise the form follows a change made on another device.
  const [draft, setDraft] = useState<PresenceDraft | null>(null);
  const { isShown, onlyChosen, chosen } = draft ?? toDraft(saved);
  const choice: PresenceChoice = {
    setting: !isShown ? 'nobody' : onlyChosen ? 'chosen' : 'friends',
    onlyChosen,
    chosen: onlyChosen ? chosen : []
  };
  const isChanged = !isSameChoice(choice, saved);
  if (draft && !isChanged) setDraft(null);
  const change = (changes: Partial<PresenceDraft>) =>
    setDraft({ isShown, onlyChosen, chosen, ...changes });

  const connections = useConnections(me);
  // By what is saved, not by the draft: a line must not jump away as it is switched.
  const friends = sortPeople(
    (connections.data ?? []).filter(person => person.relation === 'friend'),
    new Set(saved.chosen),
    language
  );
  const save = useSavePresence(me);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(choice, {
      // What is stored may differ from the draft. A change made meanwhile stays.
      onSuccess: () => setDraft(current => (current === draft ? null : current)),
      onError: error => reportError('Failed to save the online status setting', error)
    });
  };

  return (
    <section aria-labelledby={titleId} className={classNames(CARD, 'grid gap-4 p-5 md:p-8')}>
      <h2 id={titleId} className="text-lg font-medium">
        {text.presence.title}
      </h2>
      <form aria-labelledby={titleId} className="grid gap-6" onSubmit={onSubmit} noValidate>
        <div className="grid gap-3">
          <ul className="divide-y divide-border">
            <SwitchRow
              title={text.presence.show}
              checked={isShown}
              onChange={isOn => change({ isShown: isOn })}
            />
            {isShown && (
              <SwitchRow
                title={text.presence.onlyChosen}
                checked={onlyChosen}
                onChange={isOn => change({ onlyChosen: isOn })}
              />
            )}
          </ul>
          <p className="text-sm text-text-secondary">{text.presence.hint}</p>
        </div>
        {choice.setting === 'chosen' && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">{text.presence.chosenLabel}</legend>
            {friends.length === 0 ? (
              <p className="text-sm text-text-secondary">{text.presence.noFriends}</p>
            ) : (
              <ShortList
                people={friends}
                hasSearch
                renderPerson={friend => (
                  <SwitchRow
                    key={friend.id}
                    title={personName(friend)}
                    checked={chosen.includes(friend.id)}
                    onChange={isOn => {
                      const others = chosen.filter(id => id !== friend.id);
                      change({ chosen: isOn ? [...others, friend.id] : others });
                    }}
                  />
                )}
              />
            )}
          </fieldset>
        )}
        <div className="grid">
          <Button
            type="submit"
            disabled={!isChanged || save.isPending}
            className="justify-self-stretch sm:justify-self-start">
            {text.save}
          </Button>
          {/* Always mounted, so that the change is announced. */}
          <p role="status" className="text-sm not-empty:mt-4">
            {save.isPending && text.saving}
            {save.isSuccess && !isChanged && isStored(save.variables, saved) && text.saved}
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
