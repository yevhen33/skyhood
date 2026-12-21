import { PeopleError } from '../../api/people';
import type { PageMessages } from '../../i18n';

export function peopleErrorText(error: Error, t: PageMessages): string {
  if (!(error instanceof PeopleError) || error.code === 'failed') return t.account.failed;
  return t.friends.errors[error.code];
}
