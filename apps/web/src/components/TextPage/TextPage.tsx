import { useId, type ReactElement, type ReactNode } from 'react';
import { classNames } from '@skyhood/ui';

interface TextPageProps {
  title: string;
  lead: string;
  className?: string;
  children: ReactNode;
}

/** The frame of the About, Contacts, Privacy and Terms pages: a title, an introduction and the rest. */
export function TextPage({ title, lead, className, children }: TextPageProps): ReactElement {
  return (
    <div
      className={classNames(
        'grid grid-cols-1 gap-8 pt-6 pb-12 md:gap-12 md:pt-12 md:pb-16',
        className
      )}>
      <div className="grid grid-cols-1 content-start gap-3">
        <h1 className="text-2xl wrap-break-word hyphens-auto">{title}</h1>
        <p className="max-w-170 text-pretty text-text-secondary">{lead}</p>
      </div>
      {children}
    </div>
  );
}

interface TextSectionProps {
  title: string;
  children: ReactNode;
}

/** A titled part of a long text page; on wide screens the title sits on the left. */
export function TextSection({ title, children }: TextSectionProps): ReactElement {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-3 border-t border-border py-6 md:py-8 lg:grid-cols-3 lg:gap-0">
      <h2 id={titleId} className="text-lg font-medium lg:pr-6">
        {title}
      </h2>
      <div className="grid gap-3 text-text-secondary lg:col-span-2">{children}</div>
    </section>
  );
}
