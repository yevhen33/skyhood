import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { Button, TextArea, TextField } from '@skyhood/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { ideaSchema, type IdeaFormValues } from '../../lib/contactSchema';
import { EmailNote } from '../FormField/EmailNote';
import { FormStatus } from '../FormField/FormStatus';
import { HoneypotField } from '../FormField/HoneypotField';
import { useContactForm } from '../../hooks/useContactForm';
import { usePageT } from '../../i18n/pages';
import { translateValidation } from '../../i18n/validation';

interface IdeaFormProps {
  /** Id of the element that names the form, e.g. the summary of its card. */
  labelledBy: string;
}

export function IdeaForm({ labelledBy }: IdeaFormProps): ReactElement {
  const { status, send, honeypotRef } = useContactForm();
  const t = usePageT();
  const text = t.forms.idea;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<IdeaFormValues>({
    resolver: zodResolver(ideaSchema),
    defaultValues: { name: '', idea: '' },
    mode: 'onTouched'
  });

  const onSubmit = async (values: IdeaFormValues) => {
    if (await send({ kind: 'idea', ...values })) reset();
  };

  return (
    <form
      aria-labelledby={labelledBy}
      className="grid gap-6"
      onSubmit={handleSubmit(onSubmit)}
      noValidate>
      <EmailNote />
      <TextField
        id="idea-name"
        label={t.forms.fullName}
        required
        error={translateValidation(errors.name?.message, t)}
        autoComplete="name"
        {...register('name')}
      />

      <TextArea
        id="idea-text"
        label={text.idea}
        required
        error={translateValidation(errors.idea?.message, t)}
        placeholder={text.ideaPlaceholder}
        {...register('idea')}
      />

      <div className="grid">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="justify-self-stretch sm:justify-self-start">
          {t.forms.send}
        </Button>

        <FormStatus status={status} sentText={text.sent} />
      </div>

      <HoneypotField inputRef={honeypotRef} />
    </form>
  );
}
