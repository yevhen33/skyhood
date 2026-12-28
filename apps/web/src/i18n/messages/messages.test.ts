import { en, type Messages } from './en';
import { enPages, type PageMessages } from './en.pages';
import { ru } from './ru';
import { ruPages } from './ru.pages';
import { uk } from './uk';
import { ukPages } from './uk.pages';
import { LANGUAGES, type Language } from '../languages';

const MESSAGES: Record<Language, Messages & PageMessages> = {
  en: { ...en, ...enPages },
  uk: { ...uk, ...ukPages },
  ru: { ...ru, ...ruPages }
};

/** Dotted paths of every leaf (string, function or array) in a dictionary. */
function leafPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    leafPaths(child, prefix ? `${prefix}.${key}` : key)
  );
}

function leafEntries(value: unknown, prefix = ''): [string, unknown][] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [[prefix, value]];
  return Object.entries(value).flatMap(([key, child]) =>
    leafEntries(child, prefix ? `${prefix}.${key}` : key)
  );
}

function leafValues(value: unknown): unknown[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [value];
  return Object.values(value).flatMap(leafValues);
}

describe.each(LANGUAGES)('%s messages', language => {
  const messages = MESSAGES[language];

  // TypeScript already rejects a missing key; this also catches extra keys and
  // anything slipped past the type checker (e.g. through a cast).
  it('has exactly the same keys as English', () => {
    expect(leafPaths(messages).sort()).toEqual(leafPaths(MESSAGES.en).sort());
  });

  it('has no empty strings', () => {
    const empty = leafValues(messages).filter(value => value === '');
    expect(empty).toEqual([]);
  });

  // Every template renders: no missing interpolation, no "undefined" or "NaN" in the text.
  it.each(
    leafEntries(MESSAGES[language]).filter(
      (entry): entry is [string, (...args: unknown[]) => unknown] => typeof entry[1] === 'function'
    )
  )('renders %s', (_path, template) => {
    // Numbers come first in every template; 'celsius' covers the temperature unit argument.
    const text = template(2, 'celsius', 'text', 'text');
    expect(typeof text).toBe('string');
    expect(text).not.toMatch(/undefined|NaN|^$/);
  });

  // Letters that only the other Cyrillic alphabet has give away a text left untranslated.
  it('has no text from the other Cyrillic language', () => {
    const foreign = { en: /[а-яёіїєґ]/i, uk: /[ыэъё]/i, ru: /[іїєґ]/i }[language];
    const { language: names, ...rest } = messages;
    expect(names.names[language]).toBeTruthy();
    const mixed = leafValues(rest).filter(value => foreign.test(String(value)));
    expect(mixed).toEqual([]);
  });

  it('has all 16 compass points', () => {
    expect(messages.compass).toHaveLength(16);
  });
});
