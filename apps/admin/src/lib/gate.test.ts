import { describe, expect, it } from 'vitest';
import { gate, toAal, type Visitor } from './gate';

const guest: Visitor = { signedIn: false, isStaff: false, aal: 'aal1' };
const user: Visitor = { signedIn: true, isStaff: false, aal: 'aal1' };
const staffWithoutCode: Visitor = { signedIn: true, isStaff: true, aal: 'aal1' };
const staff: Visitor = { signedIn: true, isStaff: true, aal: 'aal2' };

describe('gate', () => {
  it.each([
    ['a guest', guest, '/reports', '/sign-in'],
    ['a guest', guest, '/sign-in', null],
    ['a guest', guest, '/auth/callback', null],
    ['a guest', guest, '/mfa', '/sign-in'],
    ['a user who is not staff', user, '/', '/no-access'],
    ['a user who is not staff', user, '/mfa', '/no-access'],
    ['a user who is not staff', user, '/no-access', null],
    ['staff without the second factor', staffWithoutCode, '/users', '/mfa'],
    ['staff without the second factor', staffWithoutCode, '/mfa', null],
    ['staff', staff, '/reports', null],
    ['staff', staff, '/', null],
    ['staff', staff, '/sign-in', '/'],
    ['staff', staff, '/mfa', '/'],
    ['staff', staff, '/no-access', '/']
  ] as const)('%s on %s goes to %s', (_who, visitor, path, target) => {
    expect(gate(path, visitor)).toBe(target);
  });

  it('does not take a lookalike path for a public one', () => {
    expect(gate('/sign-in-please', guest)).toBe('/sign-in');
    expect(gate('/auth/callbackx', guest)).toBe('/sign-in');
  });

  it('treats anything but aal2 as one factor', () => {
    expect(toAal('aal2')).toBe('aal2');
    expect(toAal('aal3')).toBe('aal1');
    expect(toAal(undefined)).toBe('aal1');
  });
});
