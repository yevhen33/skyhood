/** Where a request may go, decided from who is asking. Checked again by the database on every call. */

export type Aal = 'aal1' | 'aal2';

export interface Session {
  signedIn: boolean;
  aal: Aal;
}

export const SIGN_IN_PATH = '/sign-in';
export const MFA_PATH = '/mfa';
export const NO_ACCESS_PATH = '/no-access';
/** Shown in place of a page while the role can't be checked. */
export const UNAVAILABLE_PATH = '/unavailable';
export const CALLBACK_PATH = '/auth/callback';
const HOME_PATH = '/';

const isOn = (path: string, page: string): boolean => path === page || path.startsWith(`${page}/`);

/**
 * Where a request may go, decided from the session alone. Null lets it through; a path is where to
 * send it instead. The role is not checked here: the panel layout (getStaffMember) and the database
 * (RLS) enforce it and send non-staff to /no-access, so the middleware need not query the database
 * on every navigation.
 */
export function gateBySession(path: string, session: Session): string | null {
  if (isOn(path, CALLBACK_PATH)) return null;
  if (!session.signedIn) return isOn(path, SIGN_IN_PATH) ? null : SIGN_IN_PATH;
  if (session.aal !== 'aal2') return isOn(path, MFA_PATH) ? null : MFA_PATH;
  // Signed in with 2FA: just keep people off the sign-in and MFA pages.
  return [SIGN_IN_PATH, MFA_PATH].some(page => isOn(path, page)) ? HOME_PATH : null;
}

export function toAal(value: unknown): Aal {
  return value === 'aal2' ? 'aal2' : 'aal1';
}
