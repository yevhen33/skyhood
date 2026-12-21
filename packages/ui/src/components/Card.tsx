'use client';

import { useId, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { classNames } from './classNames.ts';

/** The surface of a card, for elements that aren't a titled section. */
export const CARD = 'rounded-lg border border-border bg-card font-sans text-text';

interface CardProps extends Omit<ComponentProps<'section'>, 'title'> {
  title: string;
  /** Short text on the right of the title. */
  note?: ReactNode;
}

/** A section with a title in a thin frame. */
export function Card({ title, note, className, children, ...rest }: CardProps): ReactElement {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={classNames(CARD, 'p-5 md:p-6', className)}
      {...rest}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id={titleId} className="font-sans text-lg font-medium">
          {title}
        </h2>
        {note && <p className="text-sm text-text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}
