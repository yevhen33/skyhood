'use client';

import {
  startTransition,
  useActionState,
  useRef,
  useState,
  type FormEvent,
  type ReactElement
} from 'react';
import { Button, CARD, classNames, Dialog, TextArea, TextField } from '@skyhood/ui';
import { actOnNewsletter, type NewsletterState } from '@/app/(panel)/newsletter/actions';
import { LANGUAGES, type Language } from '@/i18n/language';
import {
  MAX_BODY_LENGTH,
  MAX_SUBJECT_LENGTH,
  type NewsletterIntent,
  type NewsletterTexts
} from '@/lib/newsletter';
import type { ActionError } from '@/lib/reportQueue';

/** Only strings: a client component can't receive the message functions. */
export interface NewsletterFormText {
  title: string;
  languages: Record<Language, string>;
  subject: string;
  body: string;
  bodyHint: string;
  intents: Record<NewsletterIntent, string>;
  done: Record<Exclude<NewsletterIntent, 'start'>, string>;
  startTitle: string;
  startEffect: string;
  cancel: string;
  errors: Record<ActionError, string>;
}

interface NewsletterFormProps {
  draft: NewsletterTexts | null;
  text: NewsletterFormText;
}

export function NewsletterForm({ draft, text }: NewsletterFormProps): ReactElement {
  const form = useRef<HTMLFormElement>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [state, act, isPending] = useActionState<NewsletterState, FormData>(
    async (previous, data) => {
      const next = await actOnNewsletter(previous, data);
      setIsConfirming(false);
      return next;
    },
    {}
  );

  const run = (intent: NewsletterIntent) => {
    if (!form.current) return;
    const data = new FormData(form.current);
    data.set('intent', intent);
    startTransition(() => act(data));
  };
  // Enter in a subject saves; nothing is sent without its own button.
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    run('save');
  };

  return (
    <section aria-labelledby="draft-title" className={classNames(CARD, 'grid gap-5 p-5 md:px-6')}>
      <h2 id="draft-title" className="text-lg font-medium">
        {text.title}
      </h2>
      <form ref={form} onSubmit={handleSubmit} noValidate className="grid gap-6">
        {LANGUAGES.map(language => (
          <fieldset key={language} className="grid min-w-0 gap-4">
            <legend className="mb-3 font-medium">{text.languages[language]}</legend>
            <TextField
              name={`subject-${language}`}
              label={text.subject}
              lang={language}
              required
              maxLength={MAX_SUBJECT_LENGTH}
              defaultValue={draft?.[language].subject}
            />
            <TextArea
              name={`body-${language}`}
              label={text.body}
              hint={text.bodyHint}
              lang={language}
              required
              rows={6}
              maxLength={MAX_BODY_LENGTH}
              defaultValue={draft?.[language].body}
            />
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="secondary" disabled={isPending}>
            {text.intents.save}
          </Button>
          <Button variant="secondary" disabled={isPending} onClick={() => run('test')}>
            {text.intents.test}
          </Button>
          <Button disabled={isPending} onClick={() => setIsConfirming(true)}>
            {text.intents.start}
          </Button>
        </div>
      </form>
      <p role="status" className="text-sm empty:sr-only">
        {state.done && state.done !== 'start' && text.done[state.done]}
        {state.error && <span className="text-danger">{text.errors[state.error]}</span>}
      </p>
      <Dialog
        open={isConfirming}
        onClose={() => setIsConfirming(false)}
        title={text.startTitle}
        closeLabel={text.cancel}>
        <p className="text-text-secondary">{text.startEffect}</p>
        <Button disabled={isPending} onClick={() => run('start')}>
          {text.intents.start}
        </Button>
      </Dialog>
    </section>
  );
}
