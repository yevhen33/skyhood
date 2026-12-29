'use client';

import { startTransition, useActionState, type FormEvent, type ReactElement } from 'react';
import { Button, TextField } from '@skyhood/ui';
import { showContent, type ShowContentState } from '@/app/(panel)/reports/actions';
import { MAX_DECISION_REASON_LENGTH, type ActionError, type ContentKind } from '@/lib/reportQueue';

interface ShowContentFormProps {
  kind: ContentKind;
  id: string;
  text: {
    show: string;
    shown: string;
    reasonLabel: string;
    errors: Record<ActionError, string>;
  };
}

/** Takes back the decision to hide one conversation or reply. */
export function ShowContentForm({ kind, id, text }: ShowContentFormProps): ReactElement {
  const [state, act, isPending] = useActionState<ShowContentState, FormData>(showContent, {});
  // Dispatched by hand: a <form action> would clear the reason after an error.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => act(data));
  };
  if (state.done) {
    return (
      <p role="status" className="text-sm">
        {text.shown}
      </p>
    );
  }
  return (
    <form onSubmit={handleSubmit} noValidate className="grid justify-items-start gap-3">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <TextField
        name="reason"
        label={text.reasonLabel}
        required
        maxLength={MAX_DECISION_REASON_LENGTH}
        error={state.error && text.errors[state.error]}
      />
      <Button type="submit" variant="secondary" disabled={isPending}>
        {text.show}
      </Button>
    </form>
  );
}
