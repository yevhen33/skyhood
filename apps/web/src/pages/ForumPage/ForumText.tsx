import type { ReactElement } from 'react';
import { classNames, TEXT_LINK } from '@skyhood/ui';
import { useT } from '../../i18n';
import { linkify } from '../../lib/linkify';

interface ForumTextProps {
  text: string;
  className?: string;
}

/** What somebody wrote, with its line breaks and links. Never as HTML. */
export function ForumText({ text, className }: ForumTextProps): ReactElement {
  const t = useT();
  return (
    <p className={classNames('wrap-anywhere whitespace-pre-line', className)}>
      {linkify(text).map((part, index) =>
        part.href ? (
          <a
            key={index}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className={TEXT_LINK}>
            {part.text}
            <span className="sr-only">{t.common.opensInNewTab}</span>
          </a>
        ) : (
          part.text
        )
      )}
    </p>
  );
}
