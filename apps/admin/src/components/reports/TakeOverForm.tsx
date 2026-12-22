'use client';

import { useActionState, type ReactElement } from 'react';
import { Button } from '@skyhood/ui';
import { actOnReports } from '@/app/(panel)/reports/actions';
import type { DecisionState } from '@/lib/decisionForm';
import type { ActionError } from '@/lib/reportQueue';

interface TakeOverFormProps {
  person: string;
  label: string;
  errors: Record<ActionError, string>;
}

/** Takes reports another staff member is working on, or has left behind. */
export function TakeOverForm({ person, label, errors }: TakeOverFormProps): ReactElement {
  const [state, act, isPending] = useActionState<DecisionState, FormData>(actOnReports, {});
  return (
    <form action={act} className="grid justify-items-start gap-3">
      <input type="hidden" name="person" value={person} />
      <input type="hidden" name="intent" value="take_over" />
      <Button type="submit" variant="secondary" disabled={isPending}>
        {label}
      </Button>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {state.error && errors[state.error]}
      </p>
    </form>
  );
}
