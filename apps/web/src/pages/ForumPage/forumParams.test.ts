import { filterPath, parseFilter } from './forumParams';

describe('the filter in the address', () => {
  it.each([
    ['', { scope: 'all', topic: null }, '/forum'],
    ['scope=mine', { scope: 'mine', topic: null }, '/forum?scope=mine'],
    [
      'scope=friends&topic=parties-2',
      { scope: 'friends', topic: 'parties-2' },
      '/forum?scope=friends&topic=parties-2'
    ],
    ['scope=x&topic=Y%20z', { scope: 'all', topic: null }, '/forum']
  ])('%s', (query, filter, path) => {
    const parsed = parseFilter(new URLSearchParams(query));
    expect(parsed).toEqual(filter);
    expect(filterPath(parsed)).toBe(path);
  });
});
