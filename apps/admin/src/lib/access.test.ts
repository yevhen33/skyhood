import { describe, expect, it } from 'vitest';
import { isActiveStaff } from './access';

const now = new Date('2026-12-22T12:00:00Z');

describe('isActiveStaff', () => {
  it.each([
    ['an active moderator', { role: 'moderator', status: 'active', suspended_until: null }, true],
    ['an active admin', { role: 'admin', status: 'active', suspended_until: null }, true],
    ['a user', { role: 'user', status: 'active', suspended_until: null }, false],
    ['a banned admin', { role: 'admin', status: 'banned', suspended_until: null }, false],
    [
      'a suspended moderator',
      { role: 'moderator', status: 'suspended', suspended_until: '2026-12-23T00:00:00Z' },
      false
    ],
    [
      'a moderator whose suspension ran out',
      { role: 'moderator', status: 'suspended', suspended_until: '2026-12-22T11:00:00Z' },
      true
    ]
  ])('%s → %s', (_who, access, expected) => {
    expect(isActiveStaff(access, now)).toBe(expected);
  });
});
