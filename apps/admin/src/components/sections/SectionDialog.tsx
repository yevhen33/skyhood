'use client';

import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
  type ReactElement
} from 'react';
import { Button, Dialog } from '@skyhood/ui';
import { saveSection, type SectionState } from '@/app/(panel)/sections/actions';
import type { Language } from '@/i18n/language';
import type { ActionError } from '@/lib/reportQueue';
import type { SectionNames } from '@/lib/sectionTabs';
import { SectionNameFields } from './SectionNameFields';

/** Only strings: a client component can't receive the message functions. */
export interface SectionDialogText {
  /** On the button that opens it. */
  label: string;
  title: string;
  names: Record<Language, string>;
  save: string;
  cancel: string;
  errors: Record<ActionError, string>;
}

interface SectionDialogProps {
  /** The section to rename; unset for a new one. */
  section?: { slug: string; names: SectionNames };
  variant: 'primary' | 'secondary';
  text: SectionDialogText;
}

export function SectionDialog({ section, variant, text }: SectionDialogProps): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  const [state, act, isPending] = useActionState<SectionState, FormData>(async (previous, form) => {
    const next = await saveSection(previous, form);
    if (next.done) setIsOpen(false);
    return next;
  }, {});

  // Dispatched by hand: a <form action> would clear the names after a refusal.
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => act(data));
  };

  return (
    <>
      <Button variant={variant} className="justify-self-start" onClick={() => setIsOpen(true)}>
        {text.label}
      </Button>
      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        title={text.title}
        closeLabel={text.cancel}>
        <form onSubmit={handleSubmit} noValidate className="grid gap-5">
          {section && <input type="hidden" name="section" value={section.slug} />}
          <SectionNameFields labels={text.names} names={section?.names} />
          <Button type="submit" disabled={isPending}>
            {text.save}
          </Button>
          <p role="status" className="text-sm text-danger empty:sr-only">
            {state.error && text.errors[state.error]}
          </p>
        </form>
      </Dialog>
    </>
  );
}
