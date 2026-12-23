import { useEffect, useEffectEvent, useId, type ReactElement } from 'react';
import { useController, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Avatar, Button, CARD, classNames, TextField } from '@skyhood/ui';
import { AccountError, type SignedIn } from '../../api/account';
import { useUpdateProfile } from '../../hooks/useAccount';
import type { PageMessages } from '../../i18n';
import { usePageT } from '../../i18n/pages';
import { reportError } from '../../lib/monitoring';
import {
  profileFormSchema,
  type ProfileErrorKey,
  type ProfileFormValues
} from '../../lib/profileSchema';
import { SwitchRow } from './SwitchRow';

function translateError(key: string | undefined, t: PageMessages): string | undefined {
  return key === undefined ? undefined : t.account.errors[key as ProfileErrorKey];
}

/** The field that a refused save is about, when it's about one. */
function fieldOf(error: unknown): 'username' | 'displayName' | undefined {
  if (!(error instanceof AccountError)) return undefined;
  if (error.code === 'usernameTaken' || error.code === 'usernameReserved') return 'username';
  return error.code === 'nameReserved' ? 'displayName' : undefined;
}

const toFormValues = (profile: SignedIn['profile']): ProfileFormValues => ({
  displayName: profile.display_name ?? '',
  username: profile.username ?? '',
  visibility: profile.visibility
});

export function ProfileForm({ account }: { account: SignedIn }): ReactElement {
  const t = usePageT();
  const text = t.account;
  const save = useUpdateProfile(account.id);
  const name = account.profile.display_name ?? account.profile.username ?? account.email;
  const loaded = toFormValues(account.profile);
  const {
    control,
    register,
    handleSubmit,
    reset,
    resetField,
    setError,
    formState: { dirtyFields, errors, isDirty, isSubmitting }
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: loaded,
    mode: 'onTouched'
  });
  const visibilityId = useId();
  const { field: visibility } = useController({ control, name: 'visibility' });

  // Follows a change made on another device, except in the fields being edited.
  const isEdited = useEffectEvent((field: keyof ProfileFormValues) => Boolean(dirtyFields[field]));
  const { displayName, username, visibility: loadedVisibility } = loaded;
  useEffect(() => {
    if (!isEdited('displayName')) resetField('displayName', { defaultValue: displayName });
  }, [resetField, displayName]);
  useEffect(() => {
    if (!isEdited('username')) resetField('username', { defaultValue: username });
  }, [resetField, username]);
  useEffect(() => {
    if (!isEdited('visibility')) resetField('visibility', { defaultValue: loadedVisibility });
  }, [resetField, loadedVisibility]);

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      await save.mutateAsync(values);
      // Shows what was saved: the username in lower case, no spaces at the ends.
      reset(values);
    } catch (error) {
      const field = fieldOf(error);
      if (field && error instanceof AccountError) {
        setError(field, { message: error.code }, { shouldFocus: true });
        return;
      }
      reportError('Failed to save the profile', error);
    }
  };

  return (
    <section aria-labelledby="profile-title" className={classNames(CARD, 'grid gap-6 p-5 md:p-8')}>
      {/* The page title already says "account"; the card shows who it is. */}
      <h2 id="profile-title" className="sr-only">
        {text.profileTitle}
      </h2>
      <div className="flex items-center gap-4">
        <Avatar
          value={account.profile.avatar}
          name={name}
          size="lg"
          className="max-sm:size-16 max-sm:text-lg"
        />
        <p className="grid min-w-0 wrap-anywhere">
          <span className="text-lg font-medium">{name}</span>
          {account.profile.username && (
            <span className="text-text-secondary">@{account.profile.username}</span>
          )}
        </p>
      </div>
      <form
        aria-labelledby="profile-title"
        className="grid gap-6"
        onSubmit={handleSubmit(onSubmit)}
        noValidate>
        <TextField
          label={text.displayName}
          required
          autoComplete="name"
          error={translateError(errors.displayName?.message, t)}
          {...register('displayName')}
        />
        <TextField
          label={text.username}
          hint={text.usernameHint}
          required
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          error={translateError(errors.username?.message, t)}
          {...register('username')}
        />
        <div role="group" aria-labelledby={visibilityId} className="grid gap-2">
          <p id={visibilityId} className="text-sm font-medium">
            {text.visibility}
          </p>
          <ul className="divide-y divide-border">
            <SwitchRow
              title={text.visibilities.friends}
              checked={visibility.value !== 'nobody'}
              onChange={isOn => visibility.onChange(isOn ? 'friends' : 'nobody')}
            />
            {/* Friends are among everyone, so this one turns the other on. */}
            <SwitchRow
              title={text.visibilities.everyone}
              checked={visibility.value === 'everyone'}
              onChange={isOn => visibility.onChange(isOn ? 'everyone' : 'friends')}
            />
          </ul>
        </div>
        <div className="grid">
          <Button
            type="submit"
            disabled={!isDirty || isSubmitting}
            className="justify-self-stretch sm:justify-self-start">
            {text.save}
          </Button>
          {/* Always mounted, so that the change is announced. */}
          <p role="status" className="text-sm not-empty:mt-4">
            {save.isPending && text.saving}
            {save.isSuccess && !isDirty && text.saved}
            {save.isError && !fieldOf(save.error) && (
              <span className="text-danger">{text.failed}</span>
            )}
          </p>
        </div>
      </form>
    </section>
  );
}
