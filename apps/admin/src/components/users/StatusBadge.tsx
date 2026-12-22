import type { ReactElement } from 'react';
import { classNames } from '@skyhood/ui';
import type { Messages } from '@/i18n/en';
import { isRestricted } from '@/lib/personRules';
import { formatDateTime } from '@/lib/time';

interface StatusBadgeProps {
  person: {
    id: string;
    role: string;
    status: string;
    suspendedUntil: string | null;
    displayName: string | null;
  };
  text: Messages['users'];
  language: string;
}

export function StatusBadge({ person, text, language }: StatusBadgeProps): ReactElement {
  let label = text.status.active;
  let tone = 'bg-sunken text-text-secondary';
  if (person.status === 'banned') {
    label = text.status.banned;
    tone = 'bg-danger text-on-primary';
  } else if (isRestricted(person)) {
    label = person.suspendedUntil
      ? text.status.suspendedUntil(formatDateTime(person.suspendedUntil, language))
      : text.status.banned;
    tone = 'bg-sunken text-warning';
  }
  return (
    <span className={classNames('inline-flex rounded-full px-3 py-1 text-xs font-medium', tone)}>
      {label}
    </span>
  );
}
