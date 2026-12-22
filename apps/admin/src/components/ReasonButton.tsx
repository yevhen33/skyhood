'use client';

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
  type ReactElement
} from 'react';
import { Button, Dialog, TextArea } from '@skyhood/ui';
import type { DecisionState } from '@/lib/decisionForm';
import { MAX_DECISION_REASON_LENGTH, type ActionError } from '@/lib/reportQueue';

/** Only strings: a client component can't receive the message functions. */
export interface ReasonText {
  reasonLabel: string;
  reasonHint: string;
  cancel: string;
  errors: Record<ActionError, string>;
}

interface ReasonButtonProps {
  /** A server action: it gets the hidden fields and the reason. */
  act: (state: DecisionState, form: FormData) => Promise<DecisionState>;
  fields: Record<string, string>;
  label: string;
  title: string;
  effect: string;
  /** The look of the button that opens the dialog. */
  variant: 'secondary' | 'danger' | 'text';
  /** The look of the button that confirms: danger for what is hard to take back. */
  confirmVariant: 'primary' | 'danger';
  text: ReasonText;
}

const REASON_ERRORS = new Set<ActionError>(['reason_required', 'reason_too_long']);

/** A button that asks for the reason for the log in a dialog, then acts. */
export function ReasonButton({
  act: action,
  fields,
  label,
  title,
  effect,
  variant,
  confirmVariant,
  text
}: ReasonButtonProps): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  const [state, act, isPending] = useActionState<DecisionState, FormData>(action, {});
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
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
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
          <Button type="submit" variant={confirmVariant} disabled={isPending}>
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
