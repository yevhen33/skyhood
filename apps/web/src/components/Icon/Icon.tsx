import type { ReactElement, SVGProps } from 'react';

const PATHS = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  mail: (
    <>
      <path d="M3 5.5h18v13H3z" />
      <path d="m3.5 6.5 8.5 7 8.5-7" />
    </>
  ),
  location: (
    <>
      <path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  settings: (
    <>
      <path d="M4 8h9.5M18.5 8H20M4 16h1.5M10.5 16H20" />
      <circle cx="16" cy="8" r="2.5" />
      <circle cx="8" cy="16" r="2.5" />
    </>
  ),
  sunrise: (
    <>
      <path d="M17 18a5 5 0 0 0-10 0" />
      <path d="M12 2v7M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M8 6l4-4 4 4" />
    </>
  ),
  sunset: (
    <>
      <path d="M17 18a5 5 0 0 0-10 0" />
      <path d="M12 9V2M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M16 5l-4 4-4-4" />
    </>
  ),
  droplet: <path d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5Z" />,
  umbrella: (
    <>
      <path d="M22 12a10 10 0 0 0-20 0Z" />
      <path d="M12 12v7a2 2 0 0 0 4 0" />
    </>
  ),
  bell: <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 21h4" />,
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />,
  storm: (
    <path d="M7 14.5a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.3 1.5 3.3 3.3 0 0 1-.3 6.5M12.5 11 10 15.5h4L11.5 20" />
  ),
  frost: <path d="M12 3v18M4.200 7.5l15.600 9M19.800 7.5l-15.600 9" />,
  wind: <path d="M3 9h11a2.7 2.7 0 1 0-2.6-3.6M3 13h15.5a2.7 2.7 0 1 1-2.6 3.6M3 17h7" />,
  uv: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4" />
    </>
  ),
  star: (
    <path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.5Z" />
  ),
  share: <path d="M12 15V3.5M7.5 7.5 12 3l4.5 4.5M7 11H5.5v9.5h13V11H17" />,
  download: <path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14" />,
  add: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  checks: <path d="M1.5 12.5 6 17l9.5-9.5M12 16l1 1 9.5-9.5" />,
  expand: <path d="M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6" />,
  play: <path d="M8 5.5v13L18.5 12Z" fill="currentColor" />,
  pause: <path d="M8.500 6v12M15.500 6v12" strokeWidth={3} />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  heart: (
    <path d="M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20Z" />
  ),
  shield: <path d="M12 3 5 5.5v6c0 4.5 3 7.7 7 9.5 4-1.8 7-5 7-9.5v-6Z" />,
  gauge: <path d="M4.6 18a9 9 0 1 1 14.8 0M12 14l3.5-4.5" />,
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  cloud: <path d="M7 19h10.5a4.5 4.5 0 0 0 .6-9A6 6 0 0 0 6.6 9.2 5 5 0 0 0 7 19Z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8v.1" />
    </>
  ),
  'chevron-left': <path d="M15 5.5 8.5 12l6.5 6.5" />,
  chevron: <path d="M9 5.5 15.5 12 9 18.5" />,
  'chevron-up': <path d="m6 15 6-6 6 6" />,
  'chevron-down': <path d="m6 9 6 6 6-6" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.5" />
      <path d="M2.5 19.5a6.5 6.5 0 0 1 13 0M15.5 5.2a3.5 3.5 0 0 1 0 6.6M18 13.8a6.5 6.5 0 0 1 3.5 5.7" />
    </>
  ),
  'sign-out': <path d="M10 4.5H5v15h5M9.5 12H20M16 8l4 4-4 4" />,
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  down: <path d="M12 5v14M6 13l6 6 6-6" />,
  send: (
    <>
      <path d="M21 4 3 11l6.5 2.5L12 20z" />
      <path d="M21 4 9.5 13.5" />
    </>
  ),
  attach: (
    <path d="M18.5 10.5 10 19a4 4 0 0 1-5.7-5.7l9-9a2.7 2.7 0 0 1 3.8 3.8l-9 9a1.4 1.4 0 0 1-2-2l8.3-8.3" />
  ),
  news: <path d="M4 5h12.500v14H4zM16.500 9H20v10h-3.500M7 9h6.500M7 12h6.500M7 15h4" />,
  chat: <path d="M4 5.5h16v10H10l-4 3.5v-3.5H4z" />,
  // Round caps turn the zero-length lines into dots.
  more: <path d="M5.5 12h0M12 12h0M18.5 12h0" strokeWidth={3} />
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
  /** Accessible name. Omit for decorative icons (they are hidden from assistive tech). */
  title?: string;
}

export function Icon({ name, size = 24, title, ...rest }: IconProps): ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...rest}>
      {title && <title>{title}</title>}
      {PATHS[name]}
    </svg>
  );
}
