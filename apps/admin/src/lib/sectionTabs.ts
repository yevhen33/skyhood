import type { Language } from '@/i18n/language';

/** Tabs of the forum sections: what waits for an answer, what is there, what was refused. */
export const SECTION_TABS = ['new', 'open', 'declined'] as const;
export type SectionTab = (typeof SECTION_TABS)[number];

export const isSectionTab = (value: unknown): value is SectionTab =>
  (SECTION_TABS as readonly unknown[]).includes(value);

/** As the database checks it. */
export const SECTION_NAME_LENGTH = { min: 2, max: 40 };

export type SectionNames = Record<Language, string>;

export function parseSectionNames(form: FormData): SectionNames | null {
  const read = (language: Language): string => {
    const value = form.get(`name-${language}`);
    return typeof value === 'string' ? value.trim() : '';
  };
  const names = { en: read('en'), uk: read('uk'), ru: read('ru') };
  const areValid = Object.values(names).every(
    name => name.length >= SECTION_NAME_LENGTH.min && name.length <= SECTION_NAME_LENGTH.max
  );
  return areValid ? names : null;
}

/** How many of the others want a section with the same name. */
export function countSame(name: string, all: readonly { name: string }[]): number {
  const wanted = name.toLowerCase();
  return all.filter(other => other.name.toLowerCase() === wanted).length - 1;
}
