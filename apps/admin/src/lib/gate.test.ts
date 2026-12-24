import { describe, expect, it } from 'vitest';
import { gateBySession, toAal, type Session } from './gate';

const guest: Session = { signedIn: false, aal: 'aal1' };
const oneFactor: Session = { signedIn: true, aal: 'aal1' };
const signedIn: Session = { signedIn: true, aal: 'aal2' };

describe('gateBySession', () => {
  it.each([
    ['a guest', guest, '/reports', '/sign-in'],
    ['a guest', guest, '/sign-in', null],
    ['a guest', guest, '/auth/callback', null],
    ['a guest', guest, '/mfa', '/sign-in'],
    ['one factor', oneFactor, '/users', '/mfa'],
    ['one factor', oneFactor, '/mfa', null],
    ['one factor', oneFactor, '/sign-in', '/mfa'],
    // The role is the layout's and the database's job, so /no-access and the pages are let through.
    ['signed in', signedIn, '/reports', null],
    ['signed in', signedIn, '/', null],
    ['signed in', signedIn, '/no-access', null],
    ['signed in', signedIn, '/sign-in', '/'],
    ['signed in', signedIn, '/mfa', '/']
  ] as const)('%s on %s goes to %s', (_who, session, path, target) => {
    expect(gateBySession(path, session)).toBe(target);
  });

  it('does not take a lookalike path for a public one', () => {
    expect(gateBySession('/sign-in-please', guest)).toBe('/sign-in');
    expect(gateBySession('/auth/callbackx', guest)).toBe('/sign-in');
  });

  it('treats anything but aal2 as one factor', () => {
    expect(toAal('aal2')).toBe('aal2');
    expect(toAal('aal3')).toBe('aal1');
    expect(toAal(undefined)).toBe('aal1');
  });
});
