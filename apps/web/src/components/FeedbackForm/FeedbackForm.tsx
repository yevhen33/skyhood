import type { ReactElement } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { Button, Checkbox, RadioPills, TEXT_LINK, TextArea, TextField } from '@skyhood/ui';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormStatus } from '../FormField/FormStatus';
import { HoneypotField } from '../FormField/HoneypotField';
import { useContactForm } from '../../hooks/useContactForm';
import { usePageT } from '../../i18n/pages';
import { translateValidation } from '../../i18n/validation';
import {
  feedbackSchema,
  RATINGS,
  type FeedbackFormInput,
  type FeedbackFormValues
} from '../../lib/contactSchema';

const DEFAULT_VALUES: FeedbackFormInput = {
  name: '',
  email: '',
  rating: '' as FeedbackFormInput['rating'],
  message: '',
  terms: false
};

interface FeedbackFormProps {
  /** Id of the element that names the form, e.g. the summary of its card. */
  labelledBy: string;
}

export function FeedbackForm({ labelledBy }: FeedbackFormProps): ReactElement {
  const { status, send, honeypotRef } = useContactForm();
  const t = usePageT();
  const text = t.forms.feedback;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<FeedbackFormInput, unknown, FeedbackFormValues>({
    resolver: zodResolver(feedbackSchema),
    defaultValues: DEFAULT_VALUES,
    mode: 'onTouched'
  });

  const onSubmit = async (values: FeedbackFormValues) => {
    if (await send({ kind: 'feedback', ...values })) reset();
  };

  return (
    <form
      aria-labelledby={labelledBy}
      className="grid gap-6"
      onSubmit={handleSubmit(onSubmit)}
      noValidate>
      <TextField
        id="feedback-name"
        label={t.forms.fullName}
        required
        error={translateValidation(errors.name?.message, t)}
        autoComplete="name"
        {...register('name')}
      />

      <TextField
        id="feedback-email"
        label={text.email}
        required
        error={translateValidation(errors.email?.message, t)}
        type="email"
        autoComplete="email"
        {...register('email')}
      />

      <RadioPills
        label={text.rating}
        required
        options={RATINGS.map(value => ({ value, label: text.ratings[value] }))}
        error={translateValidation(errors.rating?.message, t)}
        inputProps={register('rating')}
      />

      <TextArea
        id="feedback-message"
        label={text.message}
        hint={text.messageHint}
        error={translateValidation(errors.message?.message, t)}
        placeholder={text.messagePlaceholder}
        {...register('message')}
      />

      <Checkbox
        id="feedback-terms"
        label={
          <>
            {text.termsBefore}
            <Link to="/privacy" className={TEXT_LINK}>
              {text.termsLink}
            </Link>
          </>
        }
        error={translateValidation(errors.terms?.message, t)}
        {...register('terms')}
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
