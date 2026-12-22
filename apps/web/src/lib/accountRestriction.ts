// Used by the functions in api/. Keep it free of app imports: Vercel runs them as unbundled ESM.

export interface AccessState {
  status: string;
  suspended_until: string | null;
}

/**
 * Suspended or banned right now: the database's rule (private.is_active_user) the other way round.
 * A suspension that has run out no longer counts.
 */
export function isRestricted(access: AccessState, now: Date = new Date()): boolean {
  if (access.status === 'active') return false;
  return !(
    access.status === 'suspended' &&
    access.suspended_until !== null &&
    new Date(access.suspended_until) <= now
  );
}
