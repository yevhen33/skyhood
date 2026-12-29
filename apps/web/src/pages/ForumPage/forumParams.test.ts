import { filterPath, parseFilter } from './forumParams';

describe('the filter in the address', () => {
  it.each([
    ['', { scope: 'all', topic: null }, '/account/forum'],
    ['scope=mine', { scope: 'mine', topic: null }, '/account/forum?scope=mine'],
    [
      'scope=friends&topic=garden',
      { scope: 'friends', topic: 'garden' },
      '/account/forum?scope=friends&topic=garden'
    ],
    ['scope=x&topic=y', { scope: 'all', topic: null }, '/account/forum']
  ])('%s', (query, filter, path) => {
    const parsed = parseFilter(new URLSearchParams(query));
    expect(parsed).toEqual(filter);
    expect(filterPath(parsed)).toBe(path);
  });
});
