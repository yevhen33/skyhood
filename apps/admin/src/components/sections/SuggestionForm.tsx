'use client';

import { startTransition, useActionState, type FormEvent, type ReactElement } from 'react';
import { Button, TextArea } from '@skyhood/ui';
import { answerSuggestion } from '@/app/(panel)/sections/actions';
import type { Language } from '@/i18n/language';
import type { ChangeState } from '@/lib/adminChange';
import { MAX_DECISION_REASON_LENGTH, type ActionError } from '@/lib/reportQueue';
import type { SectionNames } from '@/lib/sectionTabs';
import { SectionNameFields } from './SectionNameFields';

/** Only strings: a client component can't receive the message functions. */
export interface SuggestionFormText {
  names: Record<Language, string>;
  answer: string;
  answerHint: string;
  open: string;
  decline: string;
  errors: Record<ActionError, string>;
}

interface SuggestionFormProps {
  suggestion: number;
  names: Partial<SectionNames>;
  text: SuggestionFormText;
}

const ANSWER_ERRORS = new Set<ActionError>(['reason_required', 'reason_too_long']);

export function SuggestionForm({ suggestion, names, text }: SuggestionFormProps): ReactElement {
  const [state, act, isPending] = useActionState<ChangeState, FormData>(answerSuggestion, {});
  const { error } = state;

  // Dispatched by hand: a <form action> would clear the fields after a refusal.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    startTransition(() => act(data));
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-5">
      <input type="hidden" name="suggestion" value={suggestion} />
      <SectionNameFields labels={text.names} names={names} />
      {/* Several lines, so that Enter here is a new line and doesn't open the section. */}
      <TextArea
        name="answer"
        rows={2}
        label={text.answer}
        hint={text.answerHint}
        maxLength={MAX_DECISION_REASON_LENGTH}
        error={error && ANSWER_ERRORS.has(error) ? text.errors.reason_required : undefined}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" name="intent" value="open" disabled={isPending}>
          {text.open}
        </Button>
        <Button
          type="submit"
          name="intent"
          value="decline"
          variant="secondary"
          disabled={isPending}>
          {text.decline}
        </Button>
      </div>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {error && !ANSWER_ERRORS.has(error) && text.errors[error]}
      </p>
    </form>
  );
}
