import { canActOn, type StaffRole } from './reportQueue';

export const ROLES = ['user', 'moderator', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const PERSON_ACTIONS = ['lift', 'hide_name', 'ban', 'set_role', 'delete'] as const;
export type PersonAction = (typeof PERSON_ACTIONS)[number];

export const isRole = (value: unknown): value is Role =>
  (ROLES as readonly unknown[]).includes(value);

export const isPersonAction = (value: unknown): value is PersonAction =>
  (PERSON_ACTIONS as readonly unknown[]).includes(value);

export interface PersonState {
  id: string;
  role: string;
  status: string;
  suspendedUntil: string | null;
  displayName: string | null;
}

/** Suspended or banned now; a suspension that has run out doesn't count, as in the database. */
export function isRestricted(person: PersonState, now: Date = new Date()): boolean {
  if (person.status === 'banned') return true;
  return (
    person.status === 'suspended' &&
    (person.suspendedUntil === null || new Date(person.suspendedUntil) > now)
  );
}

/**
 * The buttons a staff member sees: only what the database would allow, so nobody is shown an
 * action that fails. The database checks again on every call.
 */
export function allowedActions(
  staff: { id: string; role: StaffRole },
  person: PersonState,
  now: Date = new Date()
): Set<PersonAction> {
  const allowed = new Set<PersonAction>();
  const isAdmin = staff.role === 'admin';
  // Roles are the admins' business, also between admins; never one's own.
  if (isAdmin && staff.id !== person.id) allowed.add('set_role');
  if (!canActOn(staff, person)) return allowed;
  if (isRestricted(person, now)) allowed.add('lift');
  if (person.displayName !== null) allowed.add('hide_name');
  if (person.status !== 'banned') allowed.add('ban');
  if (isAdmin) allowed.add('delete');
  return allowed;
}

/** The panel shows usernames with an @, which they don't contain. A lone @ stays: it must not match everyone. */
export const withoutAt = (query: string): string => query.replace(/^@(?=.)/, '');

/** For ilike: `%` and `_` typed by staff are letters, not patterns. */
export function likePattern(query: string): string {
  return `%${query.replace(/[\\%_]/g, character => `\\${character}`)}%`;
}
