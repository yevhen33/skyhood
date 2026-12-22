import type * as z from 'zod/mini';
import type * as Schemas from './schemas';

/** fetch() rejects with a TypeError like this when the request never reaches the server. */
export function isNetworkError(error: unknown): boolean {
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

/**
 * Requests `url` and validates the answer. The schemas and zod are a chunk of their own, loaded
 * alongside the request: the first screen doesn't need them, and the data doesn't wait for them.
 */
export async function fetchJson<T>(
  url: string,
  pickSchema: (schemas: typeof Schemas) => z.ZodMiniType<T>,
  signal?: AbortSignal
): Promise<T> {
  const [response, schemas] = await Promise.all([
    fetch(url, { signal, headers: { Accept: 'application/json' } }),
    import('./schemas')
  ]);

  if (!response.ok) {
    throw new HttpError(response.status, `Request failed with status ${response.status}`);
  }

  let body: unknown;
  try {
    body = await response.json();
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
