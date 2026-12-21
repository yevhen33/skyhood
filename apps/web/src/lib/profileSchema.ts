import * as z from 'zod/mini';

// The same rules as the checks in supabase/migrations, which have the last word.
export const MAX_DISPLAY_NAME_LENGTH = 50;
export const VISIBILITIES = ['everyone', 'friends', 'nobody'] as const;

/** Schemas carry translation keys as messages. */
export type ProfileErrorKey = 'nameRequired' | 'nameTooLong' | 'usernameInvalid' | 'usernameTaken';

const error = (key: ProfileErrorKey) => key;

export const profileFormSchema = z.object({
  displayName: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, error('nameRequired')),
      z.maxLength(MAX_DISPLAY_NAME_LENGTH, error('nameTooLong'))
    ),
  username: z
    .string()
    .check(z.trim(), z.toLowerCase(), z.regex(/^[a-z0-9_]{3,20}$/, error('usernameInvalid'))),
  visibility: z.enum(VISIBILITIES)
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

export type ProfileFormValues = z.output<typeof profileFormSchema>;
export type ProfileRow = z.output<typeof profileRowSchema>;
export type AccessRow = z.output<typeof accessRowSchema>;
