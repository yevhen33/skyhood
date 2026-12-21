'use client';

import Image from 'next/image';
import { useActionState, type ReactElement } from 'react';
import { Button, TextField } from '@skyhood/ui';
import {
  confirmMfaSetup,
  startMfaSetup,
  verifyMfa,
  type MfaState,
  type MfaStatus
} from '@/app/actions';
import type { Messages } from '@/i18n/en';

type MfaText = Messages['mfa'];

interface MfaFormProps {
  text: MfaText;
}

const IDLE: MfaState = { status: 'idle' };

function errorFor(status: MfaStatus, text: MfaText): string | undefined {
  if (status === 'wrong_code') return text.wrongCode;
  if (status === 'failed') return text.failed;
  return undefined;
}

interface CodeFormProps {
  text: MfaText;
  action: (formData: FormData) => void;
  isPending: boolean;
  error: string | undefined;
}

function CodeForm({ text, action, isPending, error }: CodeFormProps): ReactElement {
  return (
    <form action={action} className="grid gap-4">
      <TextField
        name="code"
        label={text.code}
        hint={text.codeHint}
        error={error}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        // Typing the code is the only thing to do on this screen.
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
      />
      <Button type="submit" disabled={isPending}>
        {text.confirm}
      </Button>
    </form>
  );
}

export function MfaVerify({ text }: MfaFormProps): ReactElement {
  const [state, action, isPending] = useActionState(verifyMfa, IDLE);
  return (
    <CodeForm
      text={text}
      action={action}
      isPending={isPending}
      error={errorFor(state.status, text)}
    />
  );
}

export function MfaSetup({ text }: MfaFormProps): ReactElement {
  const [started, start, isStarting] = useActionState(startMfaSetup, IDLE);
  const [confirmed, confirm, isConfirming] = useActionState(confirmMfaSetup, IDLE);
  if (!started.factorId || !started.qrCode) {
    return (
      <form action={start} className="grid gap-4">
        {started.status === 'failed' && (
          <p role="alert" className="text-sm text-danger">
            {text.failed}
          </p>
        )}
        <Button type="submit" disabled={isStarting}>
          {text.start}
        </Button>
      </form>
    );
  }

  const { factorId, qrCode, secret } = started;
  return (
    <div className="grid gap-6">
      <div className="grid justify-items-center gap-3">
        {/* The QR code is an SVG made by Supabase; a light background keeps it scannable in dark theme. */}
        <Image
          src={qrCode}
          alt={text.qr}
          width={192}
          height={192}
          unoptimized
          className="rounded-md bg-qr-bg p-2"
        />
        <p className="grid gap-1 text-center text-sm">
          <span className="text-text-secondary">{text.secret}</span>
          <code className="font-mono break-all select-all">{secret}</code>
        </p>
      </div>
      <CodeForm
        text={text}
        action={formData => {
          formData.set('factorId', factorId);
          confirm(formData);
        }}
        isPending={isConfirming}
        error={confirmed.factorId === factorId ? errorFor(confirmed.status, text) : undefined}
      />
    </div>
  );
}
