'use client';

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
  type ReactElement
} from 'react';
import { Button, RadioPills, TextArea } from '@skyhood/ui';
import { actOnPerson } from '@/app/(panel)/users/actions';
import type { DecisionState } from '@/lib/decisionForm';
import { ROLES, type Role } from '@/lib/personRules';
import { MAX_DECISION_REASON_LENGTH, type ActionError } from '@/lib/reportQueue';
import type { ReasonText } from '@/components/ReasonButton';

interface RoleFormProps {
  person: string;
  role: Role;
  text: ReasonText & { roleTitle: string; roleSave: string; roleNames: Record<Role, string> };
}

const REASON_ERRORS = new Set<ActionError>(['reason_required', 'reason_too_long']);

/** The role pills; the reason and the button appear once another role is picked. */
export function RoleForm({ person, role, text }: RoleFormProps): ReactElement {
  const [picked, setPicked] = useState<string>(role);
  const [state, act, isPending] = useActionState<DecisionState, FormData>(actOnPerson, {});
  const error = state.error;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => act(data));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      <input type="hidden" name="person" value={person} />
      <input type="hidden" name="action" value="set_role" />
      <RadioPills
        label={text.roleTitle}
        defaultValue={role}
        options={ROLES.map(value => ({ value, label: text.roleNames[value] }))}
        inputProps={{ name: 'role', onChange: event => setPicked(event.target.value) }}
      />
      {picked !== role && (
        <>
          <TextArea
            name="reason"
            label={text.reasonLabel}
            hint={text.reasonHint}
            required
            rows={2}
            maxLength={MAX_DECISION_REASON_LENGTH}
            error={error && REASON_ERRORS.has(error) ? text.errors[error] : undefined}
          />
          <Button type="submit" disabled={isPending} className="justify-self-start">
            {text.roleSave}
          </Button>
        </>
      )}
      <p role="status" className="text-sm text-danger empty:sr-only">
        {error && !REASON_ERRORS.has(error) && text.errors[error]}
      </p>
    </form>
  );
}
