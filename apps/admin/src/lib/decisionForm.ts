import {
  isDecision,
  isSuspensionDays,
  MAX_DECISION_REASON_LENGTH,
  type ActionError,
  type Decision,
  type SuspensionDays
} from './reportQueue';

/** What a form action answers when it doesn't move on to another page. */
export interface DecisionState {
  error?: ActionError;
}

export interface DecisionInput {
  person: string;
  decision: Decision;
  reason: string;
  days: SuspensionDays | null;
}

/** The decision form, checked as the database checks it, so most mistakes are named at once. */
export function parseDecisionForm(form: FormData): DecisionInput | { error: ActionError } {
  const person = form.get('person');
  const decision = form.get('decision');
  const reason = form.get('reason');
  const days = Number(form.get('days'));
  if (typeof person !== 'string') return { error: 'person_not_found' };
  if (!isDecision(decision)) return { error: 'invalid_decision' };
  if (decision === 'suspend' && !isSuspensionDays(days)) return { error: 'invalid_days' };
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (!cleanReason) return { error: 'reason_required' };
  if (cleanReason.length > MAX_DECISION_REASON_LENGTH) return { error: 'reason_too_long' };
  return {
    person,
    decision,
    reason: cleanReason,
    days: decision === 'suspend' && isSuspensionDays(days) ? days : null
  };
}
