import type { ReactElement } from 'react';
import { classNames } from '@skyhood/ui';
import { NEW_ISSUE_URL, REPOSITORY_URL } from '../../config/project';
import { Icon } from '../Icon/Icon';
import { useT } from '../../i18n';
import { usePageT } from '../../i18n/pages';

const LINKS = [
  { href: REPOSITORY_URL, label: 'sourceCode' },
  { href: NEW_ISSUE_URL, label: 'reportIssue' }
] as const;

/** Where the project lives: the open-source repository and its issue tracker. */
export function ProjectLinks({ className }: { className?: string }): ReactElement {
  const t = useT();
  const text = usePageT().about;
  return (
    <section
      aria-labelledby="project-links-title"
      className={classNames('grid content-start gap-1', className)}>
      <h2 id="project-links-title" className="text-sm font-medium text-text-muted">
        {text.projectLinksTitle}
      </h2>
      <ul className="divide-y divide-border">
        {LINKS.map(({ href, label }) => (
          <li key={href}>
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-13 items-center justify-between gap-4 transition-colors hover:text-accent">
              <span>
                {text[label]}
                <span className="sr-only">{t.common.opensInNewTab}</span>
              </span>
              <Icon name="chevron" size={16} className="shrink-0 text-text-muted" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
