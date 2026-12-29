import type { ReactElement, ReactNode } from 'react';
import { Link } from 'react-router';
import { classNames, FOCUS_RING } from '@skyhood/ui';

interface FilterLink {
  key: string;
  to: string;
  label: ReactNode;
  isCurrent: boolean;
}

interface FilterLinksProps {
  label: string;
  links: FilterLink[];
}

/** A row of pills that scrolls sideways when it's too long. */
export function FilterLinks({ label, links }: FilterLinksProps): ReactElement {
  return (
    <nav aria-label={label} className="-mx-4 min-w-0 overflow-x-auto px-4 py-1 md:mx-0 md:px-1">
      <ul className="flex gap-2">
        {links.map(link => (
          <li key={link.key} className="shrink-0">
            <Link
              to={link.to}
              aria-current={link.isCurrent ? 'true' : undefined}
              className={classNames(
                'flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
                FOCUS_RING,
                link.isCurrent
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-border bg-card text-text hover:bg-sunken'
              )}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
