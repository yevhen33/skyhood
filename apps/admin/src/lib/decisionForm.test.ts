import { describe, expect, it } from 'vitest';
import { parseDecisionForm } from './decisionForm';

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const PERSON = '3f0f7e0c-5a53-4c39-9d0b-0d7a3c9e1a11';

describe('parseDecisionForm', () => {
  it('takes a suspension with its days and a trimmed reason', () => {
    expect(
      parseDecisionForm(
        form({ person: PERSON, decision: 'suspend', days: '7', reason: '  Third report  ' })
      )
    ).toEqual({ person: PERSON, decision: 'suspend', days: 7, reason: 'Third report' });
  });

  it('drops days for other decisions', () => {
    expect(
      parseDecisionForm(form({ person: PERSON, decision: 'ban', days: '7', reason: 'Spam' }))
    ).toMatchObject({ decision: 'ban', days: null });
  });

  it.each([
    [{ decision: 'delete', reason: 'x' }, 'invalid_decision'],
    [{ decision: 'suspend', days: '3', reason: 'x' }, 'invalid_days'],
    [{ decision: 'suspend', reason: 'x' }, 'invalid_days'],
    [{ decision: 'ban', reason: '   ' }, 'reason_required'],
    [{ decision: 'ban' }, 'reason_required'],
    [{ decision: 'ban', reason: 'x'.repeat(501) }, 'reason_too_long']
  ])('refuses %o', (fields, error) => {
    expect(parseDecisionForm(form({ person: PERSON, ...fields }))).toEqual({ error });
  });
});
