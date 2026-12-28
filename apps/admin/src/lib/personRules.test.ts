import { describe, expect, it } from 'vitest';
import {
  allowedActions,
  isRestricted,
  likePattern,
  withoutAt,
  type PersonState
} from './personRules';

const now = new Date('2026-12-22T12:00:00Z');
const user: PersonState = {
  id: 'u',
  role: 'user',
  status: 'active',
  suspendedUntil: null,
  displayName: 'Oleg'
};
const moderator = { id: 'm', role: 'moderator' } as const;
const admin = { id: 'a', role: 'admin' } as const;
const actions = (staff: typeof moderator | typeof admin, person: PersonState) =>
  [...allowedActions(staff, person, now)].sort();

describe('allowedActions', () => {
  it('lets a moderator hide the name and ban an active user, nothing more', () => {
    expect(actions(moderator, user)).toEqual(['ban', 'hide_name']);
  });

  it('offers lifting only while a restriction lasts, and no second ban', () => {
    const suspended = { ...user, status: 'suspended', suspendedUntil: '2026-12-28T12:00:00Z' };
    expect(actions(moderator, suspended)).toEqual(['ban', 'hide_name', 'lift']);
    const banned = { ...user, status: 'banned' };
    expect(actions(moderator, banned)).toEqual(['hide_name', 'lift']);
    const over = { ...user, status: 'suspended', suspendedUntil: '2026-12-01T12:00:00Z' };
    expect(actions(moderator, over)).toEqual(['ban', 'hide_name']);
  });

  it('has nothing to hide once the name is gone', () => {
    expect(actions(moderator, { ...user, displayName: null })).toEqual(['ban']);
  });

  it('gives roles and deletion to admins only', () => {
    expect(actions(admin, user)).toEqual(['ban', 'delete', 'hide_name', 'set_role']);
  });

  it('lets nobody act on their own rank, but admins still change admin roles', () => {
    expect(actions(moderator, { ...user, id: 'n', role: 'moderator' })).toEqual([]);
    expect(actions(admin, { ...user, id: 'b', role: 'admin' })).toEqual(['set_role']);
  });

  it('never offers anything on oneself', () => {
    expect(actions(admin, { ...user, id: 'a', role: 'admin' })).toEqual([]);
  });
});

describe('isRestricted', () => {
  it('treats a suspension without an end as lasting', () => {
    expect(isRestricted({ ...user, status: 'suspended' }, now)).toBe(true);
  });
});

describe('withoutAt', () => {
  it('drops the @ the panel shows before a username', () => {
    expect(withoutAt('@ivan_p')).toBe('ivan_p');
    expect(withoutAt('ivan_p')).toBe('ivan_p');
    expect(withoutAt('@')).toBe('@');
  });
});

describe('likePattern', () => {
  it('finds the text anywhere and takes % and _ literally', () => {
    expect(likePattern('oleg')).toBe('%oleg%');
    expect(likePattern('50%_off\\')).toBe('%50\\%\\_off\\\\%');
  });
});
