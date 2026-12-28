import { LANGUAGES } from '../i18n/languages';
import { composeNews, composeNotice } from './accountEmail';

const SITE = 'https://weather.example';
const TOKEN = '3f0f7e0c-5a53-4c39-9d0b-0d7a3c9e1a11';

describe('news', () => {
  const news = (body: string, token: string | null = TOKEN, subject = 'New: a map') =>
    composeNews(SITE, 'uk', { subject, body }, token);

  it('keeps paragraphs and turns addresses into links', () => {
    const { text, html } = news('One\nline.\n\nSee https://weather.example/news?a=1&b=2.');
    expect(text).toContain('One\nline.\n\nSee https://weather.example/news?a=1&b=2.');
    expect(html).toContain('One<br>line.</p>');
    expect(html).toMatch(
      /<a href="https:\/\/weather\.example\/news\?a=1&amp;b=2" style="[^"]*">https:\/\/weather\.example\/news\?a=1&amp;b=2<\/a>\.</
    );
  });

  it('lets no HTML in', () => {
    const { html } = news(
      '<img src=x onerror=alert(1)> https://a.example/"onclick="x https://b.example/<b>',
      TOKEN,
      '<script>'
    );
    for (const typed of ['<img src=x', '<script>', '"onclick', '<b>']) {
      expect(html).not.toContain(typed);
    }
    expect(html).toContain('href="https://a.example/"');
  });

  it('has the link and the headers to unsubscribe', () => {
    const { text, html, headers } = news('Text');
    expect(text).toContain(`${SITE}/uk/unsubscribe#${TOKEN}`);
    expect(html).toContain(`href="${SITE}/uk/unsubscribe#${TOKEN}"`);
    expect(headers).toEqual({
      'List-Unsubscribe': `<${SITE}/api/unsubscribe?token=${TOKEN}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
    });
    expect(news('Text', null).headers).toBeUndefined();
  });
});

describe('decisions of the staff', () => {
  it.each(LANGUAGES)('says until when an account is suspended (%s)', language => {
    const { text } = composeNotice(SITE, language, 'suspended', '2027-01-12T14:30:00+00:00');
    expect(text).toMatch(/2027/);
    expect(text).toMatch(/14:30|2:30/);
    expect(text).toContain('UTC');
    expect(text).toContain('#feedback');
  });

  it.each(['banned', 'removed'] as const)('has no date when %s', kind => {
    expect(composeNotice(SITE, 'en', kind, null).text).not.toMatch(/Until|undefined/);
  });
});
