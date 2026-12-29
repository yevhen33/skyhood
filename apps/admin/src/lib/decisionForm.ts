import {
  isDecision,
  isSuspensionDays,
  MAX_DECISION_REASON_LENGTH,
  CONTENT_KINDS,
  type ActionError,
  type ContentKind,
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
  /** The reports on the screen: only what they are about may be hidden. */
  reports: number[];
}

function parseReason(form: FormData): { reason: string } | { error: ActionError } {
  const value = form.get('reason');
  const reason = typeof value === 'string' ? value.trim() : '';
  if (!reason) return { error: 'reason_required' };
  if (reason.length > MAX_DECISION_REASON_LENGTH) return { error: 'reason_too_long' };
  return { reason };
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The form that shows a hidden conversation or reply again. */
export function parseShowForm(
  form: FormData
): { kind: ContentKind; id: string; reason: string } | { error: ActionError } {
  const kind = CONTENT_KINDS.find(value => value === form.get('kind'));
  const id = form.get('id');
  if (!kind || typeof id !== 'string' || !UUID.test(id)) return { error: 'not_found' };
  const parsed = parseReason(form);
  return 'error' in parsed ? parsed : { kind, id, ...parsed };
}

/** The decision form, checked as the database checks it, so most mistakes are named at once. */
export function parseDecisionForm(form: FormData): DecisionInput | { error: ActionError } {
  const person = form.get('person');
  const decision = form.get('decision');
  const days = Number(form.get('days'));
  if (typeof person !== 'string') return { error: 'person_not_found' };
  if (!isDecision(decision)) return { error: 'invalid_decision' };
  if (decision === 'suspend' && !isSuspensionDays(days)) return { error: 'invalid_days' };
  const parsed = parseReason(form);
  if ('error' in parsed) return parsed;
  return {
    person,
    decision,
    reason: parsed.reason,
    reports: form.getAll('report').map(Number).filter(Number.isSafeInteger),
    days: decision === 'suspend' && isSuspensionDays(days) ? days : null
  };
}
