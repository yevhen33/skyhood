import type * as z from 'zod/mini';
import type * as Schemas from './schemas';

/** Longer than the service worker waits before it answers from its cache (runtimeCaching.ts). */
export const REQUEST_TIMEOUT_MS = 12_000;

export function isTimeout(error: unknown): boolean {
  // By name: a DOMException isn't an Error everywhere.
  return (
    typeof error === 'object' && error !== null && 'name' in error && error.name === 'TimeoutError'
  );
}

/** fetch() rejects with a TypeError like this when the request never reaches the server. */
export function isNetworkError(error: unknown): boolean {
  if (isTimeout(error)) return true;
  return error instanceof TypeError && /fetch|network|load failed/i.test(error.message);
}

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

/** The server answered, but not with the data we asked for (API change, proxy page, error body). */
export class InvalidResponseError extends Error {
  readonly url: string;
  readonly detail: string;

  constructor(url: string, detail: string, options?: ErrorOptions) {
    super('The weather service returned unexpected data. Please try again later.', options);
    this.name = 'InvalidResponseError';
    this.url = url;
    this.detail = detail;
  }
}

/** Runs `request` with a signal that aborts with the caller's, or when the time is up. */
async function withTimeout<T>(
  request: (signal: AbortSignal) => Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort(signal?.reason);
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel);
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException('The request took too long', 'TimeoutError'));
  }, REQUEST_TIMEOUT_MS);
  try {
    return await request(controller.signal);
  } catch (error) {
    // Some browsers drop abort's reason and reject with a generic AbortError; our timeout is still
    // a timeout.
    if (timedOut && !isTimeout(error)) {
      throw new DOMException('The request took too long', 'TimeoutError');
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

/**
 * Requests `url` and validates the answer. The schemas and zod are a chunk of their own, loaded
 * alongside the request: the first screen doesn't need them, and the data doesn't wait for them.
 */
export async function fetchJson<T>(
  url: string,
  pickSchema: (schemas: typeof Schemas) => z.ZodMiniType<T>,
  signal?: AbortSignal
): Promise<T> {
  const [{ response, text }, schemas] = await Promise.all([
    // The body can hang as well as the answer itself.
    withTimeout(async limited => {
      const answer = await fetch(url, {
        signal: limited,
        headers: { Accept: 'application/json' }
      });
      return { response: answer, text: answer.ok ? await answer.text() : '' };
    }, signal),
    import('./schemas')
  ]);

  if (!response.ok) {
    throw new HttpError(response.status, `Request failed with status ${response.status}`);
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch (error) {
    throw new InvalidResponseError(url, 'Response body is not valid JSON', { cause: error });
  }

  const apiError = schemas.apiErrorBodySchema.safeParse(body);
  if (apiError.success) {
    throw new InvalidResponseError(url, apiError.data.reason ?? 'API reported an error');
  }

  const parsed = pickSchema(schemas).safeParse(body);
  if (!parsed.success) {
    throw new InvalidResponseError(url, parsed.error.message, { cause: parsed.error });
  }
  return parsed.data;
}

export function buildUrl(base: string, params: Record<string, string | number | boolean>): string {
  const url = new URL(base);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}
