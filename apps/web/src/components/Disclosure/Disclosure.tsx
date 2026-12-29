import { useEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { CARD, classNames, FOCUS_RING } from '@skyhood/ui';
import { Icon } from '../Icon/Icon';

interface DisclosureProps {
  /** Also the URL hash that opens it, e.g. `/about#feedback`. */
  id: string;
  title: string;
  /** For the content to name itself after the summary, e.g. a form's `aria-labelledby`. */
  titleId: string;
  children: ReactNode;
}

/**
 * A card that opens and closes, on native `<details>`: keyboard and screen readers work without
 * any script, and a closed card keeps what was typed in it.
 */
export function Disclosure({ id, title, titleId, children }: DisclosureProps): ReactElement {
  const ref = useRef<HTMLDetailsElement>(null);
  const { hash } = useLocation();

  useEffect(() => {
    const details = ref.current;
    if (!details || hash !== `#${id}`) return;
    details.open = true;
    details.scrollIntoView({ block: 'start' });
  }, [hash, id]);

  return (
    <details ref={ref} id={id} className={classNames(CARD, 'group scroll-mt-24')}>
      <summary
        className={classNames(
          'flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-[inherit] px-5 py-3 md:px-8 [&::-webkit-details-marker]:hidden',
          FOCUS_RING
        )}>
        <span id={titleId} className="text-lg font-medium">
          {title}
        </span>
        <Icon
          name="chevron-down"
          size={20}
          className="shrink-0 text-text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-border p-5 md:p-8">{children}</div>
    </details>
  );
}
