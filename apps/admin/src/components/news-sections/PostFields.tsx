import type { ReactElement } from 'react';
import { TextArea, TextField } from '@skyhood/ui';
import { LANGUAGES, type Language } from '@/i18n/language';
import {
  MAX_POST_BODY_LENGTH,
  MAX_POST_TITLE_LENGTH,
  MAX_URL_LENGTH
} from '@/lib/newsSectionForms';
import type { NewsPost } from '@/lib/newsSections';

interface PostFieldsProps {
  post?: NewsPost;
  text: { languages: Record<Language, string>; title: string; body: string; url: string };
}

/** The news in every language of the site. */
export function PostFields({ post, text }: PostFieldsProps): ReactElement {
  return (
    <>
      {LANGUAGES.map(language => (
        <fieldset key={language} className="grid min-w-0 gap-4">
          <legend className="mb-3 font-medium">{text.languages[language]}</legend>
          <TextField
            name={`title-${language}`}
            label={text.title}
            lang={language}
            required
            autoComplete="off"
            maxLength={MAX_POST_TITLE_LENGTH}
            defaultValue={post?.titles[language]}
          />
          <TextArea
            name={`body-${language}`}
            label={text.body}
            lang={language}
            required
            rows={3}
            maxLength={MAX_POST_BODY_LENGTH}
            defaultValue={post?.bodies[language]}
          />
        </fieldset>
      ))}
      <TextField
        name="url"
        type="url"
        inputMode="url"
        label={text.url}
        placeholder="https://"
        autoComplete="off"
        maxLength={MAX_URL_LENGTH}
        defaultValue={post?.url ?? undefined}
      />
    </>
  );
}
