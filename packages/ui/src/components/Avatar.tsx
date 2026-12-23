import type { ReactElement } from 'react';
import { classNames } from './classNames.ts';
import {
  initials,
  parseAvatar,
  type AvatarCharacter,
  type AvatarChoice,
  type AvatarColor
} from '../avatar.ts';

const BACKGROUNDS: Record<AvatarColor, string> = {
  blue: 'fill-avatar-blue',
  amber: 'fill-avatar-amber',
  green: 'fill-avatar-green',
  navy: 'fill-avatar-navy',
  red: 'fill-avatar-red',
  violet: 'fill-avatar-violet',
  sky: 'fill-avatar-sky',
  orange: 'fill-avatar-orange'
};

const SIZES = {
  /** The header on phones, 32 px. */
  sm: 'size-8 text-xs',
  /** Lists, 40 px. */
  md: 'size-10 text-sm',
  /** The profile, 96 px. */
  lg: 'size-24 text-xl'
} as const;

const INK = 'fill-avatar-face';
const LINE = {
  className: 'stroke-avatar-face',
  fill: 'none',
  strokeWidth: 2.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
} as const;

const EYES = (
  <>
    <ellipse className={INK} cx="40" cy="55" rx="2.5" ry="3" />
    <ellipse className={INK} cx="56" cy="55" rx="2.5" ry="3" />
  </>
);
const CHEEKS = (
  <>
    <ellipse className="fill-avatar-cheek" cx="32.5" cy="62" rx="3.5" ry="2.25" />
    <ellipse className="fill-avatar-cheek" cx="63.5" cy="62" rx="3.5" ry="2.25" />
  </>
);
const SMILE = <path {...LINE} d="M42 62.5c4 3.5 8 3.5 12 0" />;

/** Faces on the 96 × 96 avatar, drawn on the cloud's lower part. */
const FACES: Record<AvatarCharacter, ReactElement> = {
  smile: (
    <>
      {EYES}
      {SMILE}
    </>
  ),
  wink: (
    <>
      <ellipse className={INK} cx="40" cy="55" rx="2.5" ry="3" />
      <path {...LINE} d="M52.5 55h7" />
      {SMILE}
    </>
  ),
  calm: (
    <>
      {EYES}
      <path {...LINE} d="M43.5 63.5h9" />
    </>
  ),
  sleep: (
    <>
      <path {...LINE} d="M36 54c2.7 2.7 5.3 2.7 8 0M52 54c2.7 2.7 5.3 2.7 8 0" />
      <path {...LINE} d="M43.5 64.5c3-1.2 6-1.2 9 0" />
    </>
  ),
  surprise: (
    <>
      {EYES}
      <ellipse className={INK} cx="48" cy="64.5" rx="3" ry="3.5" />
    </>
  ),
  cool: (
    <>
      <rect className={INK} x="34" y="51" width="28" height="7.5" rx="3.75" />
      <path {...LINE} d="M43 63c3.3 2.7 6.7 2.7 10 0" />
    </>
  ),
  happy: (
    <>
      {EYES}
      <path className={INK} d="M41.5 61.5h13c-1.6 4.8-4 7-6.5 7s-4.9-2.2-6.5-7Z" />
      {CHEEKS}
    </>
  ),
  shy: (
    <>
      {EYES}
      <path {...LINE} d="M44 62.5c2.7 2 5.3 2 8 0" />
      {CHEEKS}
    </>
  )
};

interface CloudAvatarProps {
  choice: AvatarChoice;
  className?: string;
}

/** The cloud of the logo with a face, on a coloured circle. Decorative: the name is next to it. */
export function CloudAvatar({ choice, className }: CloudAvatarProps): ReactElement {
  return (
    <svg
      viewBox="0 0 96 96"
      aria-hidden="true"
      focusable="false"
      className={classNames('shrink-0', className)}>
      <circle className={BACKGROUNDS[choice.color]} cx="48" cy="48" r="48" />
      {/* The logo's cloud, scaled into the circle. */}
      <g className="fill-avatar-cloud">
        <rect x="20.2" y="48.6" width="55.6" height="22.6" rx="11.3" />
        <circle cx="37.5" cy="49.4" r="12.8" />
        <circle cx="54.8" cy="44.9" r="16.5" />
      </g>
      {FACES[choice.character]}
    </svg>
  );
}

interface AvatarSwatchProps {
  color: AvatarColor;
  className?: string;
}

/** An avatar background alone, for choosing it. */
export function AvatarSwatch({ color, className }: AvatarSwatchProps): ReactElement {
  return (
    <svg
      viewBox="0 0 2 2"
      aria-hidden="true"
      focusable="false"
      className={classNames('shrink-0', className)}>
      <circle className={BACKGROUNDS[color]} cx="1" cy="1" r="1" />
    </svg>
  );
}

interface AvatarProps {
  /** `profiles.avatar`. Missing or unknown: the initials of the name. */
  value: string | null | undefined;
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
}

/** A person's picture in every list and on the profile. */
export function Avatar({ value, name, size = 'md', className }: AvatarProps): ReactElement {
  const choice = parseAvatar(value);
  const sizeClass = SIZES[size];
  if (choice) return <CloudAvatar choice={choice} className={classNames(sizeClass, className)} />;
  return (
    <span
      aria-hidden="true"
      className={classNames(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-sans font-medium text-accent',
        sizeClass,
        className
      )}>
      {initials(name)}
    </span>
  );
}
