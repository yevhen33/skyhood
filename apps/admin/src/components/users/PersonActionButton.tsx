'use client';

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
  type ReactElement
} from 'react';
import { Button, Dialog, TextArea } from '@skyhood/ui';
import { actOnPerson } from '@/app/(panel)/users/actions';
import type { DecisionState } from '@/lib/decisionForm';
import type { PersonAction } from '@/lib/personRules';
import { MAX_DECISION_REASON_LENGTH, type ActionError } from '@/lib/reportQueue';

/** Only strings: a client component can't receive the message functions. */
export interface ReasonText {
  reasonLabel: string;
  reasonHint: string;
  cancel: string;
  errors: Record<ActionError, string>;
}

interface PersonActionButtonProps {
  person: string;
  action: Exclude<PersonAction, 'set_role'>;
  label: string;
  title: string;
  effect: string;
  variant: 'secondary' | 'danger';
  text: ReasonText;
}

const REASON_ERRORS = new Set<ActionError>(['reason_required', 'reason_too_long']);

/** A button that asks for the reason for the log in a dialog, then acts. */
export function PersonActionButton({
  person,
  action,
  label,
  title,
  effect,
  variant,
  text
}: PersonActionButtonProps): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  const [state, act, isPending] = useActionState<DecisionState, FormData>(actOnPerson, {});
  const error = state.error;

  // Dispatched by hand: a <form action> would clear the reason after a refusal.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => act(data));
  };

  return (
    <>
      <Button variant={variant} onClick={() => setIsOpen(true)}>
        {label}
      </Button>
      <Dialog open={isOpen} onClose={() => setIsOpen(false)} title={title} closeLabel={text.cancel}>
        <form onSubmit={handleSubmit} noValidate className="grid gap-5">
          <input type="hidden" name="person" value={person} />
          <input type="hidden" name="action" value={action} />
          <p className="text-text-secondary">{effect}</p>
          <TextArea
            name="reason"
            label={text.reasonLabel}
            hint={text.reasonHint}
            required
            rows={3}
            maxLength={MAX_DECISION_REASON_LENGTH}
            error={error && REASON_ERRORS.has(error) ? text.errors[error] : undefined}
          />
          <Button
            type="submit"
            variant={action === 'lift' || action === 'hide_name' ? 'primary' : 'danger'}
            disabled={isPending}>
            {label}
          </Button>
          <p role="status" className="text-sm text-danger empty:sr-only">
            {error && !REASON_ERRORS.has(error) && text.errors[error]}
          </p>
        </form>
      </Dialog>
    </>
  );
}
