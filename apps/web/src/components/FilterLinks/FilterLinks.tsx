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
  /** After the links. */
  children?: ReactNode;
}

/** A row of pills that scrolls sideways when it's too long. */
export function FilterLinks({ label, links, children }: FilterLinksProps): ReactElement {
  return (
    <nav aria-label={label} className="-mx-4 min-w-0 overflow-x-auto px-4 py-1">
      <ul className="flex gap-2">
        {links.map(link => (
          <li key={link.key} className="shrink-0">
            <Link
              to={link.to}
              aria-current={link.isCurrent ? 'true' : undefined}
              className={classNames(
                'flex min-h-11 md:min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
                FOCUS_RING,
                link.isCurrent
                  ? 'border-transparent bg-primary text-on-primary'
                  : 'border-border bg-card text-text hover:bg-sunken'
              )}>
              {link.label}
            </Link>
          </li>
        ))}
        {children && <li className="shrink-0">{children}</li>}
      </ul>
    </nav>
  );
}
