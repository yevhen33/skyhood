export interface AccessRow {
  role: string;
  status: string;
  suspended_until: string | null;
}

/** The database's rule (private.is_staff): a suspension that has run out no longer counts. */
export function isActiveStaff(access: AccessRow, now: Date = new Date()): boolean {
  if (access.role !== 'moderator' && access.role !== 'admin') return false;
  if (access.status === 'active') return true;
  return (
    access.status === 'suspended' &&
    access.suspended_until !== null &&
    new Date(access.suspended_until) <= now
  );
}
