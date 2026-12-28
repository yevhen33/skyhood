import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod/mini';
import { Button, Checkbox, Dialog, RadioPills, TextArea } from '@skyhood/ui';
import { REPORT_REASONS } from '../../api/people';
import { useReportPerson } from '../../hooks/usePeople';
import { usePageT } from '../../i18n/pages';
import { personName, type Person } from '../../lib/peopleSchema';
import { useChatStore } from '../../store/chatStore';
import { peopleErrorText } from './peopleErrorText';

// The same limit as the check in supabase/migrations.
const MAX_DETAILS_LENGTH = 500;

const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS, { error: 'reasonRequired' }),
  details: z.string().check(z.trim(), z.maxLength(MAX_DETAILS_LENGTH, 'tooLong')),
  block: z.boolean()
});

type ReportValues = z.output<typeof reportSchema>;
type ReportInput = z.input<typeof reportSchema>;

interface ReportFormProps {
  me: string;
  person: Person;
  isBlocked: boolean;
  onClose: () => void;
}

function ReportForm({ me, person, isBlocked, onClose }: ReportFormProps): ReactElement {
  const t = usePageT();
  const text = t.friends.report;
  const report = useReportPerson(me);
  const endChatWith = useChatStore(state => state.endChatWith);
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<ReportInput, unknown, ReportValues>({
    resolver: zodResolver(reportSchema),
    defaultValues: { details: '', block: false }
  });

  if (report.isSuccess) {
    return (
      <>
        {/* The form with the focused button is gone: the focus moves to the answer, which reads it. */}
        <p role="status" tabIndex={-1} ref={node => node?.focus()} className="outline-none">
          {text.sent}
        </p>
        <Button onClick={onClose}>{text.close}</Button>
      </>
    );
  }

  const errorText = (key: string | undefined) =>
    key === 'reasonRequired' ? text.reasonRequired : key === 'tooLong' ? text.tooLong : undefined;

  return (
    <form
      className="grid gap-6"
      noValidate
      onSubmit={handleSubmit(values => {
        if (values.block) endChatWith(person.id);
        report.mutate({ person: person.id, ...values });
      })}>
      <p className="text-text-secondary">{text.text}</p>
      <RadioPills
        label={text.reason}
        required
        error={errorText(errors.reason?.message)}
        options={REPORT_REASONS.map(value => ({ value, label: text.reasons[value] }))}
        inputProps={register('reason')}
      />
      <TextArea
        label={text.details}
        hint={text.detailsHint}
        maxLength={MAX_DETAILS_LENGTH}
        error={errorText(errors.details?.message)}
        {...register('details')}
      />
      {!isBlocked && <Checkbox label={text.block} {...register('block')} />}
      <Button type="submit" disabled={report.isPending}>
        {text.send}
      </Button>
      <p role="status" className="text-sm text-danger empty:sr-only">
        {report.isError && peopleErrorText(report.error, t)}
      </p>
    </form>
  );
}

interface ReportDialogProps {
  me: string;
  person: Person | undefined;
  /** Already blocked: the form doesn't offer it again. */
  isBlocked: boolean;
  onClose: () => void;
}

export function ReportDialog({ me, person, isBlocked, onClose }: ReportDialogProps): ReactElement {
  const t = usePageT();
  return (
    <Dialog
      open={person !== undefined}
      onClose={onClose}
      title={person ? t.friends.report.title(personName(person)) : ''}
      closeLabel={t.account.cancel}>
      {/* A new form for each person. */}
      {person && (
        <ReportForm
          key={person.id}
          me={me}
          person={person}
          isBlocked={isBlocked}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
