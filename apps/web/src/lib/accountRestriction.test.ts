import { isRestricted } from './accountRestriction';

const now = new Date('2026-12-22T12:00:00Z');

describe('isRestricted', () => {
  it.each([
    ['active', null, false],
    ['banned', null, true],
    ['suspended', '2026-12-23T00:00:00Z', true],
    ['suspended', '2026-12-22T11:00:00Z', false],
    ['suspended', null, true]
  ])('%s until %s → %s', (status, until, expected) => {
    expect(isRestricted({ status, suspended_until: until }, now)).toBe(expected);
  });
});
