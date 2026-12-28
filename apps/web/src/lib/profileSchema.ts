import * as z from 'zod/mini';

// The same rules as the checks in supabase/migrations, which have the last word.
export const MAX_DISPLAY_NAME_LENGTH = 50;
export const VISIBILITIES = ['everyone', 'friends', 'nobody'] as const;

/** Schemas carry translation keys as messages. */
export type ProfileErrorKey =
  | 'nameRequired'
  | 'nameTooLong'
  | 'nameReserved'
  | 'usernameInvalid'
  | 'usernameTaken'
  | 'usernameReserved';

const error = (key: ProfileErrorKey) => key;

// Pasted text can carry these unseen, so they are cleaned up instead of refused. The same steps as
// private.clean_name() in supabase/migrations.
// The first part keeps the flags of England, Scotland and Wales, spelled with invisible letters.
const HIDDEN =
  /(\u{1F3F4}[\u{E0061}-\u{E007A}]{5}\u{E007F})|(?![\t-\r]|\p{Join_Control}|\uFE0F)[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/gu;
// U+FE0F asks for the colour picture of an emoji and does nothing after other characters.
const STRAY_EMOJI_MARK =
  /(?<![\u00A9\u00AE\u203C-\u2BFF\u3030\u303D\u3297\u3299\u{1F000}-\u{1FAFF}])\uFE0F(?!\u20E3)/gu;
// Joiners belong inside emoji and in scripts such as Persian and Hindi, not next to Latin, Greek
// or Cyrillic letters, spaces, the ends of the name or each other.
const STRAY_JOINER =
  /\p{Join_Control}(?![^\0-\u058F\u1680\u2000-\u206F\u3000])|(?<![^\0-\u058F\u1680\u2000-\u206F\u3000])\p{Join_Control}/gu;

function cleanName(value: string): string {
  return value
    .replace(HIDDEN, '$1')
    .replace(STRAY_EMOJI_MARK, '')
    .replace(STRAY_JOINER, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const profileFormSchema = z.object({
  displayName: z
    .string()
    .check(
      z.overwrite(cleanName),
      z.minLength(1, error('nameRequired')),
      z.maxLength(MAX_DISPLAY_NAME_LENGTH, error('nameTooLong'))
    ),
  username: z
    .string()
    .check(z.trim(), z.toLowerCase(), z.regex(/^[a-z0-9_]{3,20}$/, error('usernameInvalid')))
});

export const profileRowSchema = z.object({
  username: z.nullable(z.string()),
  display_name: z.nullable(z.string()),
  /** "<character>-<colour>"; null shows initials. */
  avatar: z.nullable(z.string()),
  visibility: z.enum(VISIBILITIES)
});

export const accessRowSchema = z.object({
  status: z.enum(['active', 'suspended', 'banned']),
  suspended_until: z.nullable(z.string())
});

export type Visibility = (typeof VISIBILITIES)[number];
export type ProfileFormValues = z.output<typeof profileFormSchema>;
export type ProfileRow = z.output<typeof profileRowSchema>;
export type AccessRow = z.output<typeof accessRowSchema>;
