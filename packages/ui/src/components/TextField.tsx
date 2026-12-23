'use client';

import { useId, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { classNames } from './classNames.ts';

interface FieldText {
  label: string;
  hint?: string;
  error?: string;
}

interface FieldProps extends FieldText {
  id: string;
  required?: boolean;
  children: ReactNode;
}

type TextFieldProps = FieldText & ComponentProps<'input'>;
type SelectProps = FieldText & ComponentProps<'select'>;
type TextAreaProps = FieldText & ComponentProps<'textarea'>;

// The focus is in base.css.
const CONTROL =
  'w-full rounded-md border border-border-strong bg-card px-4 py-3 font-sans text-base text-text transition-colors placeholder:text-text-muted enabled:hover:border-text disabled:cursor-not-allowed disabled:opacity-40 aria-invalid:border-danger';

const hintId = (id: string): string => `${id}-hint`;
const errorId = (id: string): string => `${id}-error`;

function describe(id: string, { hint, error }: FieldText, own?: string): string | undefined {
  return classNames(own, hint && hintId(id), error && errorId(id)) || undefined;
}

function Field({ id, label, hint, error, required, children }: FieldProps): ReactElement {
  return (
    <div className="grid gap-2 font-sans">
      <label htmlFor={id} className="text-sm font-medium text-text">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>
      {children}
      {hint && (
        <p id={hintId(id)} className="text-xs text-text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId(id)} className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** A single-line input with its label, hint and error wired up for screen readers. */
export function TextField({
  label,
  hint,
  error,
  id,
  className,
  'aria-describedby': describedBy,
  ...rest
}: TextFieldProps): ReactElement {
  const ownId = useId();
  const fieldId = id ?? ownId;
  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={rest.required}>
      <input
        {...rest}
        id={fieldId}
        className={classNames(CONTROL, className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe(fieldId, { label, hint, error }, describedBy)}
      />
    </Field>
  );
}

/** The multi-line version of TextField. */
export function TextArea({
  label,
  hint,
  error,
  id,
  className,
  rows = 4,
  'aria-describedby': describedBy,
  ...rest
}: TextAreaProps): ReactElement {
  const ownId = useId();
  const fieldId = id ?? ownId;
  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={rest.required}>
      <textarea
        {...rest}
        id={fieldId}
        rows={rows}
        className={classNames(CONTROL, 'resize-y', className)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describe(fieldId, { label, hint, error }, describedBy)}
      />
    </Field>
  );
}

/** A native drop-down list with the same label, hint and error. Options are its children. */
export function Select({
  label,
  hint,
  error,
  id,
  className,
  'aria-describedby': describedBy,
  ...rest
}: SelectProps): ReactElement {
  const ownId = useId();
  const fieldId = id ?? ownId;
  return (
    <Field id={fieldId} label={label} hint={hint} error={error} required={rest.required}>
      {/* Our own arrow: the browser's is too close to the edge. */}
      <span className="relative grid">
        <select
          {...rest}
          id={fieldId}
          className={classNames(
            CONTROL,
            'cursor-pointer appearance-none truncate pr-12',
            className
          )}
          aria-invalid={error ? true : undefined}
          aria-describedby={describe(fieldId, { label, hint, error }, describedBy)}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4">
          <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-text-muted stroke-2">
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </span>
    </Field>
  );
}
