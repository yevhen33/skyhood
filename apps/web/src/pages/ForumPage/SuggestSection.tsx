import { useState, type FormEvent, type ReactElement } from 'react';
import { Button, Dialog, TextArea, TextField } from '@skyhood/ui';
import { useSuggestSection } from '../../hooks/useForum';
import { usePageT } from '../../i18n/pages';
import { MAX_SECTION_DESCRIPTION, SECTION_NAME_LENGTH } from '../../lib/forumSchema';
import { peopleErrorText } from '../FriendsPage/peopleErrorText';
import { useSignInPrompt } from './signInPrompt';

interface SuggestFormProps {
  onSent: () => void;
}

function SuggestForm({ onSent }: SuggestFormProps): ReactElement {
  const t = usePageT();
  const text = t.forum.suggest;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [wasChecked, setWasChecked] = useState(false);
  const suggest = useSuggestSection();
  const isNameShort = name.trim().length < SECTION_NAME_LENGTH.min;
  const isDescriptionEmpty = description.trim() === '';

  const send = (event: FormEvent) => {
    event.preventDefault();
    // A form in a portal still tells the form around it.
    event.stopPropagation();
    setWasChecked(true);
    if (isNameShort || isDescriptionEmpty || suggest.isPending) return;
    suggest.mutate({ name, description }, { onSuccess: onSent });
  };

  return (
    <form noValidate className="grid gap-6" onSubmit={send}>
      <TextField
        label={text.name}
        maxLength={SECTION_NAME_LENGTH.max}
        autoComplete="off"
        value={name}
        onChange={event => setName(event.target.value)}
        error={wasChecked && isNameShort ? text.nameLength : undefined}
      />
      <TextArea
        label={text.description}
        rows={3}
        maxLength={MAX_SECTION_DESCRIPTION}
        value={description}
        onChange={event => setDescription(event.target.value)}
        error={wasChecked && isDescriptionEmpty ? text.descriptionEmpty : undefined}
      />
      <p className="text-sm text-text-secondary">{text.hint}</p>
      <Button type="submit" disabled={suggest.isPending}>
        {text.send}
      </Button>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {suggest.isError && peopleErrorText(suggest.error, t)}
      </p>
    </form>
  );
}

interface SuggestSectionProps {
  className?: string;
}

/** The button with its dialog. */
export function SuggestSection({ className }: SuggestSectionProps): ReactElement {
  const t = usePageT();
  const text = t.forum.suggest;
  const askToSignIn = useSignInPrompt();
  const [state, setState] = useState<'closed' | 'open' | 'sent'>('closed');
  const close = () => setState('closed');
  return (
    <>
      <Button
        variant="text"
        className={className}
        onClick={askToSignIn ?? (() => setState('open'))}>
        {text.open}
      </Button>
      <Dialog
        open={state !== 'closed'}
        onClose={close}
        title={text.open}
        closeLabel={t.account.cancel}
        hasSearch>
        {state === 'open' && <SuggestForm onSent={() => setState('sent')} />}
        <p role="status" className="text-text-secondary empty:sr-only">
          {state === 'sent' && `${text.sent} ${text.hint}`}
        </p>
      </Dialog>
    </>
  );
}
