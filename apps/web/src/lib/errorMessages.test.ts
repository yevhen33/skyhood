import { HttpError, InvalidResponseError } from '../api/http';
import { ModuleLoadError } from './lazyModule';
import { GENERIC_ERROR_MESSAGE, toUserMessage } from './errorMessages';

afterEach(() => vi.unstubAllGlobals());

describe('toUserMessage', () => {
  it.each([
    [new HttpError(429, 'Request failed with status 429'), /busy right now/],
    [new HttpError(502, 'Request failed with status 502'), /temporarily unavailable/],
    [new HttpError(400, 'Request failed with status 400'), /could not handle this request/],
    [new TypeError('Failed to fetch'), /check your internet connection/i],
    [new DOMException('Too long', 'TimeoutError'), /check your internet connection/i],
    [
      new ModuleLoadError(1, new TypeError('Failed to fetch dynamically imported module')),
      /^This page could not be loaded/
    ],
    [new InvalidResponseError('https://x', 'bad'), /unexpected data/],
    [new Error('Cannot read properties of undefined'), new RegExp(GENERIC_ERROR_MESSAGE)],
    [new TypeError('Cannot read properties of undefined'), new RegExp(GENERIC_ERROR_MESSAGE)],
    ['a string', new RegExp(GENERIC_ERROR_MESSAGE)]
  ])('maps %o to a friendly message', (error, expected) => {
    const message = toUserMessage(error);
    expect(message).toMatch(expected);
    expect(message).not.toMatch(/status \\d{3}|undefined|TypeError/);
  });

  it('treats any failure while the browser is offline as a connection problem', () => {
    vi.stubGlobal('navigator', { ...navigator, onLine: false });
    expect(toUserMessage(new Error('weird'))).toMatch(/internet connection/);
  });
});
