import { useId, useState, type FormEvent, type ReactElement } from 'react';
import { Button, CARD, classNames } from '@skyhood/ui';
import type { SignedIn } from '../../api/account';
import { useUpdateVisibility } from '../../hooks/useAccount';
import { usePageT } from '../../i18n/pages';
import { reportError } from '../../lib/monitoring';
import type { Visibility } from '../../lib/profileSchema';
import { SwitchRow } from './SwitchRow';

/** Who finds the profile: nobody, friends or everyone signed in. */
export function VisibilitySettings({ account }: { account: SignedIn }): ReactElement {
  const text = usePageT().account;
  const titleId = useId();
  const save = useUpdateVisibility(account.id);
  const saved = account.profile.visibility;
  // Only what is being changed here: otherwise the card follows a change made on another device.
  const [draft, setDraft] = useState<Visibility | null>(null);
  const visibility = draft ?? saved;
  const isChanged = visibility !== saved;
  if (draft && !isChanged) setDraft(null);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(visibility, {
      onError: error => reportError('Failed to save who sees the profile', error)
    });
  };

  return (
    <section aria-labelledby={titleId} className={classNames(CARD, 'grid gap-4 p-5 md:p-8')}>
      <h2 id={titleId} className="text-lg font-medium">
        {text.visibility}
      </h2>
      <form aria-labelledby={titleId} className="grid gap-6" onSubmit={onSubmit} noValidate>
        {/* A change during the save would be lost once the answer comes. */}
        <ul className="divide-y divide-border">
          <SwitchRow
            title={text.visibilities.friends}
            checked={visibility !== 'nobody'}
            disabled={save.isPending}
            onChange={isOn => setDraft(isOn ? 'friends' : 'nobody')}
          />
          {/* Friends are among everyone, so this one turns the other on. */}
          <SwitchRow
            title={text.visibilities.everyone}
            checked={visibility === 'everyone'}
            disabled={save.isPending}
            onChange={isOn => setDraft(isOn ? 'everyone' : 'friends')}
          />
        </ul>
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
            {save.isSuccess && !isChanged && text.saved}
            {save.isError && <span className="text-danger">{text.failed}</span>}
          </p>
        </div>
      </form>
    </section>
  );
}
