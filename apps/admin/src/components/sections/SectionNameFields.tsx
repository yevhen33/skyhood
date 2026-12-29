import type { ReactElement } from 'react';
import { TextField } from '@skyhood/ui';
import { LANGUAGES, type Language } from '@/i18n/language';
import { SECTION_NAME_LENGTH, type SectionNames } from '@/lib/sectionTabs';

interface SectionNameFieldsProps {
  labels: Record<Language, string>;
  names?: Partial<SectionNames>;
}

/** The name of a section in every language of the site. */
export function SectionNameFields({ labels, names = {} }: SectionNameFieldsProps): ReactElement {
  return (
    <>
      {LANGUAGES.map(language => (
        <TextField
          key={language}
          name={`name-${language}`}
          label={labels[language]}
          lang={language}
          required
          autoComplete="off"
          maxLength={SECTION_NAME_LENGTH.max}
          defaultValue={names[language]}
        />
      ))}
    </>
  );
}
