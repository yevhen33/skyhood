import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchMenuCounts, mergeCounts } from './menuCounts';

const COUNTS = {
  reports: { count: 1, label: ', 1 new' },
  sections: { count: 0, label: '' },
  messages: { count: 2, label: '2 new' }
};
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
    ['a count is missing', Response.json({ reports: COUNTS.reports })]
  ])('returns nothing when %s', async (_case, response) => {
    answer(response);
    expect(await fetchMenuCounts()).toBeNull();
  });
});

describe('mergeCounts', () => {
  it('keeps the shown number only for the count that failed', () => {
    const messages = { count: 3, label: '3 new' };
    expect(mergeCounts(COUNTS, { reports: null, sections: null, messages })).toEqual({
      reports: COUNTS.reports,
      sections: COUNTS.sections,
      messages
    });
  });
});
