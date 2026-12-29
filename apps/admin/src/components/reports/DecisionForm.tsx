'use client';

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
  type ReactElement
} from 'react';
import { Button, RadioPills, TextArea } from '@skyhood/ui';
import { actOnReports } from '@/app/(panel)/reports/actions';
import type { DecisionState } from '@/lib/decisionForm';
import {
  DECISIONS,
  MAX_DECISION_REASON_LENGTH,
  type ActionError,
  type Decision
} from '@/lib/reportQueue';

/** Only strings: a client component can't receive the message functions. */
export interface DecisionFormText {
  decisionTitle: string;
  decisions: Record<Decision, string>;
  daysTitle: string;
  days: { value: string; label: string }[];
  reasonLabel: string;
  reasonHint: string;
  apply: string;
  take: string;
  errors: Record<ActionError, string>;
}

interface DecisionFormProps {
  person: string;
  /** New reports can be taken first; taken ones only decided. */
  canTake: boolean;
  /** The ids of the reports on the screen. */
  reports: number[];
  /** Something they wrote was reported, so it can be hidden. */
  hasContent: boolean;
  text: DecisionFormText;
}

const FIELD_ERRORS = new Set<ActionError>([
  'invalid_decision',
  'invalid_days',
  'reason_required',
  'reason_too_long'
]);

export function DecisionForm({
  person,
  reports,
  canTake,
  hasContent,
  text
}: DecisionFormProps): ReactElement {
  const [state, act, isPending] = useActionState<DecisionState, FormData>(actOnReports, {});
  const [decision, setDecision] = useState<string>('');
  const error = state.error;
  // Dispatched by hand: a <form action> would clear the fields, also the reason, after an error.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => act(data));
  };
  const fieldError = (...codes: ActionError[]) =>
    error && codes.includes(error) ? text.errors[error] : undefined;

  return (
    // Checked on the server, so that "Take" isn't stopped by an empty reason.
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      <input type="hidden" name="person" value={person} />
      {reports.map(id => (
        <input key={id} type="hidden" name="report" value={id} />
      ))}
      <RadioPills
        label={text.decisionTitle}
        required
        error={fieldError('invalid_decision')}
        options={DECISIONS.filter(value => hasContent || value !== 'hide_content').map(value => ({
          value,
          label: text.decisions[value]
        }))}
        inputProps={{ name: 'decision', onChange: event => setDecision(event.target.value) }}
      />
      {decision === 'suspend' && (
        <RadioPills
          label={text.daysTitle}
          required
          error={fieldError('invalid_days')}
          options={text.days}
          inputProps={{ name: 'days' }}
        />
      )}
      <TextArea
        name="reason"
        label={text.reasonLabel}
        hint={text.reasonHint}
        required
        rows={3}
        maxLength={MAX_DECISION_REASON_LENGTH}
        error={fieldError('reason_required', 'reason_too_long')}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="intent" value="apply" disabled={isPending}>
          {text.apply}
        </Button>
        {canTake && (
          <Button type="submit" name="intent" value="take" variant="secondary" disabled={isPending}>
            {text.take}
          </Button>
        )}
      </div>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {error && !FIELD_ERRORS.has(error) && text.errors[error]}
      </p>
    </form>
  );
}
