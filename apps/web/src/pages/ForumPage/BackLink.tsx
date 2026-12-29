import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { classNames, FOCUS_RING } from '@skyhood/ui';
import { Icon } from '../../components/Icon/Icon';

interface BackLinkProps {
  to: string;
  label: string;
}

export function BackLink({ to, label }: BackLinkProps): ReactElement {
  return (
    <Link
      to={to}
      className={classNames(
        '-ml-1 inline-flex min-h-11 items-center gap-1 justify-self-start rounded-md text-sm font-medium text-accent',
        FOCUS_RING
      )}>
      <Icon name="chevron" size={20} className="rotate-180" />
      {label}
    </Link>
  );
}
