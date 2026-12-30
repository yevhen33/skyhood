// Avatar values, stored as "<character>-<colour>" in profiles.avatar. The database check in
// supabase/migrations allows the same pairs.

export const AVATAR_CHARACTERS = [
  'smile',
  'wink',
  'calm',
  'sleep',
  'surprise',
  'cool',
  'happy',
  'shy'
] as const;

export const AVATAR_COLORS = [
  'blue',
  'amber',
  'green',
  'navy',
  'red',
  'violet',
  'sky',
  'orange'
] as const;

export type AvatarCharacter = (typeof AVATAR_CHARACTERS)[number];
export type AvatarColor = (typeof AVATAR_COLORS)[number];

export interface AvatarChoice {
  character: AvatarCharacter;
  color: AvatarColor;
}

/** The background a character gets the first time someone picks one. */
export const DEFAULT_AVATAR_COLOR: AvatarColor = 'blue';

const isOneOf = <T extends string>(list: readonly T[], value: string): value is T =>
  (list as readonly string[]).includes(value);

/** A known pair, or null: then the initials are shown. */
export function parseAvatar(value: string | null | undefined): AvatarChoice | null {
  const match = /^([a-z]+)-([a-z]+)$/.exec(value ?? '');
  if (!match) return null;
  const [, character = '', color = ''] = match;
  return isOneOf(AVATAR_CHARACTERS, character) && isOneOf(AVATAR_COLORS, color)
    ? { character, color }
    : null;
}

export function formatAvatar({ character, color }: AvatarChoice): string {
  return `${character}-${color}`;
}

/** Up to two letters: of the first two words, or the first two of one word. */
export function initials(name: string): string {
  const words = name.trim().replace(/^@/, '').split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1
      ? [words[0], words[1]].map(word => Array.from(word ?? '')[0] ?? '')
      : Array.from(words[0] ?? '').slice(0, 2);
  return letters.join('').toLocaleUpperCase();
}

/**
 * The name of a control that shows only an avatar. It holds the initials that are seen there, so that
 * people who control the page by voice can say them (WCAG 2.5.3).
 */
export function labelWithInitials(
  label: string,
  { avatar, name }: { avatar: string | null | undefined; name: string }
): string {
  const seen = parseAvatar(avatar) ? '' : initials(name);
  // By the name alone: "Account" isn't where people see "AC".
  const isInName = name
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .some(word => word.startsWith(seen.toLowerCase()));
  return !seen || isInName ? label : `${seen}, ${label}`;
}
