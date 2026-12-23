import indexHtml from '../../index.html?raw';
import { applyPageHead, escapeHtml, fullTitle, STATIC_PAGES } from './pageHead';

// The real index.html: if its head tags change shape, prerendering must fail loudly.

function meta(html: string, attribute: string, key: string): string | undefined {
  return new RegExp(`<meta\\s+${attribute}="${key}"\\s+content="([^"]*)"`).exec(html)?.[1];
}

describe('applyPageHead', () => {
  it('sets the title, description, Open Graph and Twitter tags and canonical URL', () => {
    const html = applyPageHead(indexHtml, {
      language: 'en',
      title: 'About · Skyhood',
      description: 'What it does.',
      url: 'https://weather.example/about'
    });
    expect(html).toContain('<title>About · Skyhood</title>');
    expect(meta(html, 'name', 'description')).toBe('What it does.');
    expect(meta(html, 'property', 'og:title')).toBe('About · Skyhood');
    expect(meta(html, 'property', 'og:description')).toBe('What it does.');
    expect(meta(html, 'name', 'twitter:title')).toBe('About · Skyhood');
    expect(meta(html, 'name', 'twitter:description')).toBe('What it does.');
    expect(html).toContain('<link rel="canonical" href="https://weather.example/about" />');
    // Everything else (scripts, styles, CSP-relevant markup) is untouched.
    expect(html.replace(/\s+/g, '').length).toBeGreaterThan(
      indexHtml.replace(/\s+/g, '').length - 400
    );
    expect(html).toContain('<div id="root"></div>');
  });

  it('updates og:url when the build has one', () => {
    const withUrl = indexHtml.replace(
      '<!-- seo:absolute-tags -->',
      '<meta property="og:url" content="https://weather.example/" />'
    );
    const html = applyPageHead(withUrl, {
      language: 'en',
      title: 't',
      description: 'd',
      url: 'https://weather.example/privacy'
    });
    expect(meta(html, 'property', 'og:url')).toBe('https://weather.example/privacy');
  });

  it('leaves out the canonical link without a URL', () => {
    expect(
      applyPageHead(indexHtml, { language: 'en', title: 't', description: 'd' })
    ).not.toContain('canonical');
  });

  it('escapes text so a place name cannot inject markup', () => {
    const html = applyPageHead(indexHtml, {
      language: 'en',
      title: 'Weather in "<script>alert(1)</script>"',
      description: 'A & B'
    });
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain(
      '<title>Weather in &quot;&lt;script&gt;alert(1)&lt;/script&gt;&quot;</title>'
    );
    expect(meta(html, 'name', 'description')).toBe('A &amp; B');
    expect(escapeHtml(`<a href="x">&</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });

  it("keeps `$` sequences in a place name literal ($&, $', $1)", () => {
    const title = "Weather in $& $' $` $1";
    const html = applyPageHead(indexHtml, {
      language: 'en',
      title,
      description: title,
      url: 'https://weather.example/search/1?$&'
    });
    const escaped = escapeHtml(title);
    expect(html).toContain(`<title>${escaped}</title>`);
    expect(meta(html, 'property', 'og:title')).toBe(escaped);
    expect(meta(html, 'name', 'twitter:description')).toBe(escaped);
    expect(html).toContain(
      '<link rel="canonical" href="https://weather.example/search/1?$&amp;" />'
    );
  });

  it('fails when index.html no longer has a tag it must replace', () => {
    const broken = indexHtml.replace(/<meta\s+property="og:title"[^>]*>/, '');
    expect(() => applyPageHead(broken, { language: 'en', title: 't', description: 'd' })).toThrow(
      /og:title/
    );
  });

  it('builds titles from the app name and has a description for every static page', () => {
    expect(fullTitle('Privacy')).toBe('Privacy · Skyhood');
    for (const page of Object.values(STATIC_PAGES)) {
      expect(page.description.length).toBeGreaterThan(50);
      expect(page.description.length).toBeLessThanOrEqual(160);
    }
  });
});
