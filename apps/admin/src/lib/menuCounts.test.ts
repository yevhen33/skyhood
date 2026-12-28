import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchMenuCounts } from './menuCounts';

const COUNTS = { reports: 1, messages: 2, reportsLabel: ', 1 new', messagesLabel: '2 new' };
const answer = (response: Response | Error) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response)))
  );

describe('fetchMenuCounts', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns the counts', async () => {
    answer(Response.json(COUNTS));
    expect(await fetchMenuCounts()).toEqual(COUNTS);
  });

  it.each([
    ['the network is down', new TypeError('Failed to fetch')],
    ['the session ended', Response.json({ error: 'not_staff' }, { status: 403 })],
    ['the answer is a page', new Response('<!DOCTYPE html>')],
    ['a count is missing', Response.json({ reports: 1 })]
  ])('returns nothing when %s', async (_case, response) => {
    answer(response);
    expect(await fetchMenuCounts()).toBeNull();
  });
});
