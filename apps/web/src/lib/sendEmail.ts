// Used by the functions in api/, the only place that knows the email provider (Resend).

const RESEND_URL = 'https://api.resend.com/emails';

export interface EmailContent {
  subject: string;
  text: string;
  html?: string;
  reply_to?: string;
  headers?: Record<string, string>;
}

interface EmailDelivery {
  apiKey: string;
  from: string;
  to: string;
  timeoutMs: number;
  /** Resend sends one email per key within 24 hours, however often it's asked. */
  idempotencyKey?: string;
}

/** Whether the provider took the email. Never throws, and never logs an address. */
export async function sendEmail(
  email: EmailContent,
  { apiKey, from, to, timeoutMs, idempotencyKey }: EmailDelivery
): Promise<boolean> {
  try {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        // Resend rejects requests without it.
        'User-Agent': 'contact-form/1.0',
        ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey })
      },
      body: JSON.stringify({ from, to: [to], ...email }),
      signal: AbortSignal.timeout(timeoutMs)
    });
    // Status only: the provider's error text can quote email addresses.
    if (!response.ok) console.error('The email was rejected, status', response.status);
    return response.ok;
  } catch (error) {
    console.error('The email request failed', error);
    return false;
  }
}
