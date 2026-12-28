import { HttpError, InvalidResponseError, isNetworkError } from '../api/http';
import { ModuleLoadError } from './lazyModule';
import { en, type Messages } from '../i18n/messages/en';

export const GENERIC_ERROR_MESSAGE = en.errors.generic;

function isNetworkFailure(error: unknown): boolean {
  // Not any TypeError: a bug in our code is not the user's connection.
  return isNetworkError(error) || (typeof navigator !== 'undefined' && !navigator.onLine);
}

/** A message that is safe and useful to show to users; never raw status codes or JS errors. */
export function toUserMessage(error: unknown, t: Messages = en): string {
  if (error instanceof InvalidResponseError) return t.errors.invalidResponse;
  if (error instanceof HttpError) {
    if (error.status === 429) return t.errors.busy;
    if (error.status >= 500) return t.errors.serverDown;
    return t.errors.badRequest;
  }
  // By now the browser's error reads like a failed request to the weather service.
  if (error instanceof ModuleLoadError) return t.errors.moduleLoad;
  if (isNetworkFailure(error)) return t.errors.network;
  return t.errors.generic;
}
