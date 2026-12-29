import { linkify } from './linkify';

const link = (href: string) => ({ text: href, href });

describe('linkify', () => {
  it.each([
    ['no links', [{ text: 'no links' }]],
    ['', []],
    ['https://a.com', [link('https://a.com')]],
    ['see https://a.com/b, ok', [{ text: 'see ' }, link('https://a.com/b'), { text: ', ok' }]],
    ['(https://a.com/b).', [{ text: '(' }, link('https://a.com/b'), { text: ').' }]],
    ['https://a.com/b_(c)', [link('https://a.com/b_(c)')]],
    ['https://a.com http://b.com', [link('https://a.com'), { text: ' ' }, link('http://b.com')]]
  ])('%s', (text, parts) => {
    expect(linkify(text)).toEqual(parts);
  });

  it.each(['javascript:alert(1)', 'data:text/html,x', 'www.a.com', 'https://'])(
    'leaves %s as text',
    text => {
      expect(linkify(text).some(part => part.href)).toBe(false);
    }
  );

  it('works without URL.canParse, as in Safari 16', () => {
    vi.stubGlobal(
      'URL',
      class extends URL {
        static canParse = undefined as never;
      }
    );
    expect(linkify('https://a.com')).toEqual([link('https://a.com')]);
    vi.unstubAllGlobals();
  });

  it('ends an address before markup', () => {
    expect(linkify('https://a.com"onclick="x')[0]).toEqual(link('https://a.com'));
  });
});
