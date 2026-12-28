import { useRef, useState } from 'react';
import { sendContact } from '../api/contact';
import { HttpError } from '../api/http';
import type { ContactRequest } from '../lib/contactSchema';
import { reportError } from '../lib/monitoring';

export type SendStatus = 'idle' | 'sending' | 'sent' | 'error' | 'tooMany';

/** What a bot typed. Browser autofill doesn't count: it's a person's own details. */
function readHoneypot(input: HTMLInputElement | null): string {
  return !input || input.matches(':autofill') ? '' : input.value;
}

type WithoutHoneypot<T> = T extends unknown ? Omit<T, 'website'> : never;

/** Sends a form to the author and tracks the result. `send` resolves to true when accepted. */
export function useContactForm() {
  const [status, setStatus] = useState<SendStatus>('idle');
  const honeypotRef = useRef<HTMLInputElement>(null);

  const send = async (submission: WithoutHoneypot<ContactRequest>): Promise<boolean> => {
    setStatus('sending');
    try {
      await sendContact({ ...submission, website: readHoneypot(honeypotRef.current) });
      setStatus('sent');
      return true;
    } catch (error) {
      if (error instanceof HttpError && error.status === 429) {
        setStatus('tooMany');
        return false;
      }
      reportError('Failed to send a contact form', error);
      setStatus('error');
      return false;
    }
  };

  return { status, send, honeypotRef };
}
