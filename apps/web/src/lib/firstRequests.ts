// Requests sent before the app has loaded (src/firstLoad.ts), for the app to pick up.

export interface Answer {
  response: Response;
  text: string;
}

/** By address. */
export const firstRequests = new Map<string, Promise<Answer>>();

/** The body can hang as well as the answer itself, so both are waited for. */
export async function request(url: string, signal: AbortSignal): Promise<Answer> {
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  return { response, text: response.ok ? await response.text() : '' };
}
