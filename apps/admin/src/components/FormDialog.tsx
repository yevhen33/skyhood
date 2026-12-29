'use client';

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
  type ReactElement,
  type ReactNode
} from 'react';
import { Button, Dialog } from '@skyhood/ui';
import type { ChangeState } from '@/lib/adminChange';
import type { ActionError } from '@/lib/reportQueue';

/** Only strings: a client component can't receive the message functions. */
export interface FormDialogText {
  /** On the button that opens it. */
  label: string;
  title: string;
  save: string;
  cancel: string;
  errors: Record<ActionError, string>;
}

interface FormDialogProps {
  /** A server action: it gets the hidden fields and those in `children`. */
  act: (state: ChangeState, form: FormData) => Promise<ChangeState>;
  fields?: Record<string, string>;
  variant: 'primary' | 'secondary' | 'text';
  text: FormDialogText;
  children: ReactNode;
}

/** A button that opens a form in a dialog, which closes once the change is made. */
export function FormDialog({
  act: action,
  fields = {},
  variant,
  text,
  children
}: FormDialogProps): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  const [state, act, isPending] = useActionState<ChangeState, FormData>(async (previous, form) => {
    const next = await action(previous, form);
    if (next.done) setIsOpen(false);
    return next;
  }, {});

  // Dispatched by hand: a <form action> would clear the fields after a refusal.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => act(data));
  };

  return (
    <>
      <Button variant={variant} className="justify-self-start" onClick={() => setIsOpen(true)}>
        {text.label}
      </Button>
      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        title={text.title}
        closeLabel={text.cancel}>
        <form onSubmit={handleSubmit} noValidate className="grid gap-5">
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          {children}
          <Button type="submit" disabled={isPending}>
            {text.save}
          </Button>
          <p role="status" className="text-sm text-danger empty:sr-only">
            {state.error && text.errors[state.error]}
          </p>
        </form>
      </Dialog>
    </>
  );
}
