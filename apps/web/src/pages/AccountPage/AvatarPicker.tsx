import { useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import {
  Avatar,
  AVATAR_CHARACTERS,
  AVATAR_COLORS,
  AvatarSwatch,
  Button,
  CARD,
  classNames,
  CloudAvatar,
  DEFAULT_AVATAR_COLOR,
  formatAvatar,
  parseAvatar,
  type AvatarChoice
} from '@skyhood/ui';
import type { SignedIn } from '../../api/account';
import { useUpdateAvatar } from '../../hooks/useAccount';
import { usePageT } from '../../i18n/pages';
import { reportError } from '../../lib/monitoring';

/**
 * Round radio buttons with a picture: the native inputs give arrow keys and the group. The light
 * edge keeps the navy option visible in the dark theme.
 */
const OPTION = classNames(
  'relative grid cursor-pointer place-items-center rounded-full border-2 border-border p-0.5',
  'has-checked:border-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent'
);
const INPUT = 'absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0';

interface OptionGroupProps {
  label: string;
  children: ReactNode;
}

function OptionGroup({ label, children }: OptionGroupProps): ReactElement {
  const labelId = useId();
  return (
    <div role="radiogroup" aria-labelledby={labelId} className="grid gap-2">
      <p id={labelId} className="text-sm font-medium">
        {label}
      </p>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}

/** Pick a cloud character and its background, or go back to initials. */
export function AvatarPicker({ account }: { account: SignedIn }): ReactElement {
  const t = usePageT();
  const text = t.account;
  const save = useUpdateAvatar(account.id);
  const sectionRef = useRef<HTMLElement>(null);
  const name = account.profile.display_name ?? account.profile.username ?? '';
  const saved = parseAvatar(account.profile.avatar);
  const [choice, setChoice] = useState<AvatarChoice | null>(saved);
  const groupName = useId();
  const isChanged = (choice && formatAvatar(choice)) !== (saved && formatAvatar(saved));

  const pick = (change: Partial<AvatarChoice>) => {
    save.reset();
    setChoice(current => ({
      character: change.character ?? current?.character ?? 'smile',
      color: change.color ?? current?.color ?? DEFAULT_AVATAR_COLOR
    }));
  };

  const onSave = async () => {
    try {
      await save.mutateAsync(choice && formatAvatar(choice));
    } catch (error) {
      reportError('Failed to save the avatar', error);
    }
  };

  // Characters are shown on the chosen background, blue before any is chosen.
  const color = choice?.color ?? DEFAULT_AVATAR_COLOR;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="avatar-title"
      className={classNames(CARD, 'grid gap-6 p-5 md:p-8')}>
      <h2 id="avatar-title" className="text-lg font-medium">
        {text.avatarTitle}
      </h2>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <figure className="grid justify-items-center gap-2">
          <Avatar
            value={choice && formatAvatar(choice)}
            name={name}
            size="lg"
            className="sm:size-30"
          />
          <figcaption className="text-xs text-text-muted">{text.avatarPreview}</figcaption>
        </figure>
        {choice && (
          <Button
            variant="text"
            onClick={() => {
              save.reset();
              setChoice(null);
              // The button goes away with the choice: the focus moves on to the characters.
              sectionRef.current
                ?.querySelector<HTMLInputElement>(`input[name="${groupName}-character"]`)
                ?.focus();
            }}>
            <Avatar value={null} name={name} className="mr-2 -ml-1" />
            {text.avatarInitials}
          </Button>
        )}
      </div>
      <OptionGroup label={text.avatarCharacter}>
        {AVATAR_CHARACTERS.map(character => (
          <label key={character} className={OPTION}>
            <input
              type="radio"
              name={`${groupName}-character`}
              value={character}
              checked={choice?.character === character}
              onChange={() => pick({ character })}
              aria-label={text.avatarCharacters[character]}
              className={INPUT}
            />
            <CloudAvatar choice={{ character, color }} className="size-11" />
          </label>
        ))}
      </OptionGroup>
      <OptionGroup label={text.avatarBackground}>
        {AVATAR_COLORS.map(option => (
          <label key={option} className={OPTION}>
            <input
              type="radio"
              name={`${groupName}-color`}
              value={option}
              checked={choice?.color === option}
              onChange={() => pick({ color: option })}
              aria-label={text.avatarColors[option]}
              className={INPUT}
            />
            <AvatarSwatch color={option} className="size-11" />
          </label>
        ))}
      </OptionGroup>
      <div className="grid">
        <Button
          disabled={!isChanged || save.isPending}
          onClick={onSave}
          className="justify-self-stretch sm:justify-self-start">
          {text.avatarSave}
        </Button>
        {/* Always mounted, so that the change is announced. */}
        <p role="status" className="text-sm not-empty:mt-4">
          {save.isPending && text.saving}
          {save.isSuccess && !isChanged && text.saved}
          {save.isError && <span className="text-danger">{text.failed}</span>}
        </p>
      </div>
    </section>
  );
}
