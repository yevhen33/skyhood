import { PeopleError } from '../../api/people';
import type { PageMessages } from '../../i18n';

export function peopleErrorText(error: Error, t: PageMessages): string {
  if (!(error instanceof PeopleError) || error.code === 'failed') return t.account.failed;
  return t.friends.errors[error.code];
}

/** A conversation that was deleted, or isn't for this person. */
export function isGone(error: Error | null): boolean {
  return error instanceof PeopleError && error.code === 'gone';
}

/** The account is suspended or banned. */
export function isNotActive(error: Error | null): boolean {
  return error instanceof PeopleError && error.code === 'notActive';
}
