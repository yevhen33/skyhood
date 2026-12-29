import { describe, expect, it } from 'vitest';
import { parseDecisionForm, parseShowForm } from './decisionForm';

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
    ).toEqual({
      person: PERSON,
      decision: 'suspend',
      days: 7,
      reason: 'Third report',
      reports: []
    });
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

it('passes on the reports on the screen', () => {
  const data = form({ person: PERSON, decision: 'hide_content', reason: 'Ads' });
  for (const id of ['3', '4', 'x']) data.append('report', id);
  expect(parseDecisionForm(data)).toMatchObject({ reports: [3, 4] });
});

describe('parseShowForm', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  it('reads what to show again', () => {
    expect(parseShowForm(form({ kind: 'reply', id, reason: ' A mistake ' }))).toEqual({
      kind: 'reply',
      id,
      reason: 'A mistake'
    });
  });
  it.each([
    [{ kind: 'photo', id, reason: 'x' }, 'not_found'],
    [{ kind: 'thread', id: '1', reason: 'x' }, 'not_found'],
    [{ kind: 'thread', id, reason: ' ' }, 'reason_required']
  ])('%o → %s', (values, error) => {
    expect(parseShowForm(form(values))).toEqual({ error });
  });
});
