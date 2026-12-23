/** Where a request may go, decided from who is asking. Checked again by the database on every call. */

export type Aal = 'aal1' | 'aal2';

export interface Visitor {
  signedIn: boolean;
  /** An active moderator or admin. */
  isStaff: boolean;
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

/** Null lets the request through; a path is where to send it instead. */
export function gate(path: string, visitor: Visitor): string | null {
  if (isOn(path, CALLBACK_PATH)) return null;
  if (!visitor.signedIn) return isOn(path, SIGN_IN_PATH) ? null : SIGN_IN_PATH;
  if (!visitor.isStaff) return isOn(path, NO_ACCESS_PATH) ? null : NO_ACCESS_PATH;
  if (visitor.aal !== 'aal2') return isOn(path, MFA_PATH) ? null : MFA_PATH;
  return [SIGN_IN_PATH, MFA_PATH, NO_ACCESS_PATH].some(page => isOn(path, page)) ? HOME_PATH : null;
}

export function toAal(value: unknown): Aal {
  return value === 'aal2' ? 'aal2' : 'aal1';
}
