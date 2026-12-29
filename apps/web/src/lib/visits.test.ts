import { STATIC_PAGES } from '../config/pageHead';
import { initVisitCounter, visitUrl } from './visits';

const ORIGIN = 'https://weather.example';
const script = () => document.head.querySelector('script[src="/_vercel/insights/script.js"]');

afterEach(() => {
  vi.unstubAllEnvs();
  script()?.remove();
  delete window.vaq;
});

describe('visitUrl', () => {
  it.each(Object.keys(STATIC_PAGES))('keeps %s', path => {
    expect(visitUrl(ORIGIN + path)).toBe(ORIGIN + path);
  });

  it.each([
    ['/search/703448', '/search/[id]'],
    ['/search/703448/?from=x', '/search/[id]'],
    ['/search?q=Lviv', '/search'],
    ['/?latitude=50.45&longitude=30.52', '/'],
    ['/about#feedback', '/about'],
    ['/account?code=secret', '/account'],
    ['/uk/unsubscribe#key', '/unsubscribe'],
    ['/account/friends?add=ann', '/account'],
    ['/uk', '/'],
    ['/uk/search/703448', '/search/[id]'],
    ['/ru/account/friends?add=ann', '/account'],
    ['/forum?topic=travel', '/forum'],
    ['/uk/forum/11111111-1111-4111-8111-111111111111', '/forum'],
    ['/ann@example.com', '/404']
  ])('reports %s as %s', (path, reported) => {
    expect(visitUrl(ORIGIN + path)).toBe(ORIGIN + reported);
  });
});

describe('initVisitCounter', () => {
  it('loads nothing unless it is turned on', () => {
    vi.stubEnv('VITE_COUNT_VISITS', '');
    initVisitCounter();
    expect(script()).toBeNull();
    expect(window.vaq).toBeUndefined();
  });

  it('waits for the page to load and strips the address before anything is sent', () => {
    vi.stubEnv('VITE_COUNT_VISITS', 'true');
    const readyState = vi.spyOn(document, 'readyState', 'get').mockReturnValue('interactive');
    initVisitCounter();
    expect(script()).toBeNull();

    readyState.mockReturnValue('complete');
    window.dispatchEvent(new Event('load'));
    expect(script()).not.toBeNull();
    const [name, beforeSend] = window.vaq?.[0] ?? [];
    expect(name).toBe('beforeSend');
    expect(beforeSend?.({ type: 'pageview', url: `${ORIGIN}/search/703448?q=Kyiv` })).toEqual({
      type: 'pageview',
      url: `${ORIGIN}/search/[id]`
    });
  });
});
