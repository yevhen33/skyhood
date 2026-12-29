import { describe, expect, it } from 'vitest';
import { parseFeedForm, parsePostForm } from './newsSectionForms';

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

const POST = {
  section: 'app',
  'title-en': ' Forum ',
  'title-uk': 'Форум',
  'title-ru': 'Форум',
  'body-en': 'One\r\nTwo',
  'body-uk': 'Текст',
  'body-ru': 'Текст',
  url: ''
};

describe('parsePostForm', () => {
  it('reads the texts in the order of the database', () => {
    expect(parsePostForm(form(POST))).toEqual({
      section: 'app',
      titles: ['Forum', 'Форум', 'Форум'],
      bodies: ['One\nTwo', 'Текст', 'Текст'],
      url: null,
      post: null
    });
    expect(parsePostForm(form({ ...POST, post: '7', url: 'https://skyhood.app' }))).toMatchObject({
      post: 7,
      url: 'https://skyhood.app'
    });
  });

  it.each([
    [{ 'title-uk': ' ' }, 'invalid_post'],
    [{ 'body-ru': 'x'.repeat(601) }, 'invalid_post'],
    [{ url: 'http://skyhood.app' }, 'invalid_link'],
    [{ url: 'javascript:alert(1)' }, 'invalid_link']
  ])('refuses %o', (changes, error) => {
    expect(parsePostForm(form({ ...POST, ...changes }))).toEqual({ error });
  });
});

describe('parseFeedForm', () => {
  const FEED = {
    section: 'world',
    name: 'Example',
    url: 'https://example.com',
    terms: 'https://example.com/terms'
  };

  it('reads the feed', () => {
    expect(parseFeedForm(form(FEED))).toEqual({
      section: 'world',
      name: 'Example',
      url: 'https://example.com/',
      terms_url: 'https://example.com/terms'
    });
  });

  it.each([
    [{ name: 'E' }, 'invalid_feed'],
    [{ url: 'example.com/rss' }, 'invalid_link'],
    [{ terms: '' }, 'invalid_link']
  ])('refuses %o', (changes, error) => {
    expect(parseFeedForm(form({ ...FEED, ...changes }))).toEqual({ error });
  });
});
