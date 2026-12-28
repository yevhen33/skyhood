import { HttpError } from './http';

export const UNSUBSCRIBE_API_URL = '/api/unsubscribe';
const TIMEOUT_MS = 15_000;

/** `token` comes from the link in an email with news. */
export async function unsubscribe(token: string): Promise<void> {
  const response = await fetch(`${UNSUBSCRIBE_API_URL}?token=${encodeURIComponent(token)}`, {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  // 204 and nothing else: a captive portal can answer 200 with its own page.
  if (response.status !== 204) throw new HttpError(response.status, 'Unsubscribing failed');
}
