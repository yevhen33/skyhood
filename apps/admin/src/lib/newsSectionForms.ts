import { LANGUAGES } from '@/i18n/language';
import type { ActionError } from './reportQueue';

/** As the database checks them. */
export const MAX_POST_TITLE_LENGTH = 120;
export const MAX_POST_BODY_LENGTH = 600;
export const MAX_URL_LENGTH = 500;

export interface PostInput {
  section: string;
  titles: string[];
  bodies: string[];
  url: string | null;
  post: number | null;
}

const isHttps = (url: string): boolean =>
  URL.canParse(url) && url.startsWith('https://') && url.length <= MAX_URL_LENGTH;

const field = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === 'string' ? value.replaceAll('\r\n', '\n').trim() : '';
};

export function parsePostForm(form: FormData): PostInput | { error: ActionError } {
  // In the order in which the database takes them: en, uk, ru.
  const titles = LANGUAGES.map(language => field(form, `title-${language}`));
  const bodies = LANGUAGES.map(language => field(form, `body-${language}`));
  const areFilled =
    titles.every(title => title && title.length <= MAX_POST_TITLE_LENGTH) &&
    bodies.every(body => body && body.length <= MAX_POST_BODY_LENGTH);
  if (!areFilled) return { error: 'invalid_post' };
  const url = field(form, 'url');
  if (url && !isHttps(url)) return { error: 'invalid_link' };
  const post = Number(field(form, 'post'));
  return {
    section: field(form, 'section'),
    titles,
    bodies,
    url: url || null,
    post: Number.isSafeInteger(post) && post > 0 ? post : null
  };
}

export interface FeedInput {
  section: string;
  name: string;
  url: string;
  terms_url: string;
}

export function parseFeedForm(form: FormData): FeedInput | { error: ActionError } {
  const name = field(form, 'name');
  const url = field(form, 'url');
  const terms = field(form, 'terms');
  if (name.length < 2 || name.length > 40) return { error: 'invalid_feed' };
  if (!isHttps(url) || !isHttps(terms)) return { error: 'invalid_link' };
  // "https://example.com" is stored with its slash, as the database expects an address with a path.
  return { section: field(form, 'section'), name, url: new URL(url).href, terms_url: terms };
}
