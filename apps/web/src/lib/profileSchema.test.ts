import { describe, expect, it } from 'vitest';
import { profileFormSchema } from './profileSchema';

function parseName(displayName: string) {
  return profileFormSchema.safeParse({ displayName, username: 'sky_fan', visibility: 'friends' });
}

describe('profileFormSchema', () => {
  it.each([
    ['An\u200Bna', 'Anna'],
    ['\u202EAnna\u2060 ', 'Anna'],
    ['Anna\u00A0\u3000B', 'Anna B'],
    ['An\tna', 'An na'],
    ['An\u200Dna', 'Anna'],
    ['Anna \u200D B', 'Anna B'],
    ['An\uFEFFna', 'Anna'],
    ['An\uFE0Fna', 'Anna'],
    ['a\uFE0F\u200D\u{1F525}', 'a\u{1F525}']
  ])('cleans the name %j', (value, expected) => {
    expect(parseName(value).data?.displayName).toBe(expected);
  });

  it.each([
    'Анна-Марія О’Ніл',
    '\u2600\uFE0F Sun',
    '\u{1F469}\u200D\u{1F4BB} Anna',
    '\u2764\uFE0F\u200D\u{1F525}',
    '1\uFE0F\u20E3',
    '\u0639\u0644\u06CC\u200C\u0631\u0636\u0627',
    '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}'
  ])('keeps the name %j', value => {
    expect(parseName(value).data?.displayName).toBe(value);
  });

  it.each(['', ' ', '\u200B', '\u3164', '\u2800', '\uFE0F', '\u200D'])(
    'asks for a name after %j',
    value => {
      expect(parseName(value).error?.issues[0]?.message).toBe('nameRequired');
    }
  );
});
