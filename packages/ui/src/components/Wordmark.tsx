import type { ReactElement } from 'react';
import { WORDMARK } from './wordmarkShapes.ts';

interface WordmarkProps {
  /** The name read out instead of the picture. */
  label: string;
}

/** The name as a logo: the "oo" is a sun and a moon. The letters take the text color. */
export function Wordmark({ label }: WordmarkProps): ReactElement {
  return (
    <svg
      width={WORDMARK.width}
      height={WORDMARK.height}
      viewBox="0 0 103 33"
      role="img"
      aria-label={label}
      focusable="false"
      className="shrink-0">
      <path className="fill-current" d={WORDMARK.letters} />
      <circle className="fill-sun" {...WORDMARK.sun} />
      <circle className="fill-moon-disc" {...WORDMARK.moonDisc} />
      <path className="fill-moon" d={WORDMARK.moon} />
    </svg>
  );
}
