import type { ReactElement, SVGProps } from 'react';

/** Section and control glyphs for the sidebar. Stroked, 24px, in the colour of the text around it. */
const PATHS = {
  overview: (
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" />
    </>
  ),
  reports: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4h12l-2.2 4L17 12H5" />
    </>
  ),
  sections: (
    <>
      <path d="M4 5h12v9H9l-3.5 3v-3H4z" />
      <path d="M19 9h1.5v8H19v2.5L16 17h-4" />
    </>
  ),
  newsSections: (
    <>
      <path d="M4 6h9M4 12h9M4 18h5" />
      <path d="M17 13v8M13 17h8" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M3.5 20a6 6 0 0 1 11 0" />
      <path d="M16 5.2a3.4 3.4 0 0 1 0 5.6" />
      <path d="M15.5 14.6A6 6 0 0 1 20.5 20" />
    </>
  ),
  news: (
    <>
      <path d="M4 5h13v15H4z" />
      <path d="M17 8.5h3V18a2 2 0 0 1-3 1.7" />
      <path d="M7 8.5h7M7 12h7M7 15.5h4" />
    </>
  ),
  messages: (
    <>
      <path d="M3 5.5h18v13H3z" />
      <path d="m3.5 6.5 8.5 7 8.5-7" />
    </>
  ),
  newsletter: (
    <>
      <path d="M21 3 10.5 13.5" />
      <path d="m21 3-6.5 18-4-7.5L3 9.5z" />
    </>
  ),
  log: (
    <>
      <path d="M8 6h12M8 12h12M8 18h12" />
      <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  menu: (
    <>
      <circle cx="12" cy="5" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
      <circle cx="12" cy="19" r="1.5" fill="currentColor" stroke="none" />
    </>
  )
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
}

/** Decorative by default: the link or button around it carries the accessible name. */
export function Icon({ name, size = 22, ...rest }: IconProps): ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}>
      {PATHS[name]}
    </svg>
  );
}
