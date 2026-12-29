// The news as text, for bots that don't run JS. Not a function: Vercel skips files that start with an
// underscore.
import { BOT_TEXTS } from '../src/config/botTexts.js';
import { escapeHtml } from '../src/config/pageHead.js';
import type { Language } from '../src/i18n/languages.js';
import { enPages, type PageMessages } from '../src/i18n/messages/en.pages.js';
import { ruPages } from '../src/i18n/messages/ru.pages.js';
import { ukPages } from '../src/i18n/messages/uk.pages.js';
import { formatArea } from '../src/lib/countries.js';
import {
  FRESH_FOR_HEADER,
  newsResponseSchema,
  type NewsEvent,
  type NewsResponse
} from '../src/lib/newsSchema.js';
import { eventDate, eventPlace, eventTitle, newsDay } from '../src/lib/newsText.js';
import type { Units } from '../src/lib/unitDefaults.js';
import { MESSAGES } from './_cityPage.js';

export const PAGE_MESSAGES: Record<Language, PageMessages> = {
  en: enPages,
  uk: ukPages,
  ru: ruPages
};

/** Mostly in the CDN. When it has to ask its sources first, a messenger wouldn't wait for them. */
const NEWS_TIMEOUT_MS = 2500;
const DEFAULT_FRESH_SECONDS = 2 * 60;
const GDACS_LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/';
const METRIC: Units = {
  temperature: 'celsius',
  windSpeed: 'ms',
  precipitation: 'mm',
  pressure: 'hpa'
};

/** Known to the minute, not only to the day. */
const isExact = ({ type }: NewsEvent) => type === 'earthquake' || type === 'storm';

export interface FreshNews {
  news: NewsResponse;
  freshSeconds: number;
}

export async function loadNews(origin: string): Promise<FreshNews> {
  const response = await fetch(new URL('/api/news', origin), {
    signal: AbortSignal.timeout(NEWS_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return {
    news: newsResponseSchema.parse(await response.json()),
    freshSeconds: Number(response.headers.get(FRESH_FOR_HEADER)) || DEFAULT_FRESH_SECONDS
  };
}

/** `news` is null when it didn't load: the page still says what it is about. */
export function newsText(news: NewsResponse | null, language: Language): string {
  const t = MESSAGES[language];
  const text = PAGE_MESSAGES[language].news;
  const link = (url: string, title: string) =>
    `<a href="${escapeHtml(url)}">${escapeHtml(title)}</a>`;
  const events = (news?.events ?? []).map(event => {
    const place = eventPlace(event, METRIC, t, text);
    const details = [
      place && [place.text, place.wind].filter(Boolean).join(', '),
      isExact(event) ? `${eventDate(event, t, text, 'UTC')} UTC` : eventDate(event, t, text)
    ].filter(Boolean);
    return `<li>${link(event.url, eventTitle(event, METRIC, t, text))}: ${escapeHtml(details.join(', '))}</li>`;
  });
  const droughts = (news?.droughts ?? []).map(({ url, countries }) => {
    const area = formatArea(countries, t.locale, text.regions, text.andMore);
    return `<li>${link(url, area)}</li>`;
  });
  const sections = (news?.sections ?? []).map(({ slug, names }) => {
    const posts = (news?.posts ?? [])
      .filter(post => post.section === slug)
      .map(({ titles, bodies, url, time }) => {
        const more = url ? ` ${link(url, text.readMore)}` : '';
        return `<li><h3>${escapeHtml(titles[language])}</h3><p>${escapeHtml(bodies[language])}${more}</p><p>${escapeHtml(newsDay(time, t))}</p></li>`;
      });
    const headlines = (news?.headlines ?? [])
      .filter(headline => headline.section === slug)
      .map(
        ({ title, source, url, time }) =>
          `<li>${link(url, title)}: ${escapeHtml(`${source}, ${newsDay(time, t)}`)}</li>`
      );
    return `<h2>${escapeHtml(names[language])}</h2><ul>${[...posts, ...headlines].join('')}</ul>`;
  });
  const enso = news?.enso;
  const ensoState =
    enso &&
    (enso.phase === 'neutral' ? text.enso.neutral : text.enso[enso.stage ?? 'active'][enso.phase]);
  const updated = news && `${news.updatedAt.slice(0, 16).replace('T', ' ')} UTC`;
  const missing = (news?.unavailable ?? []).map(source => text.missing[source]);
  // An empty list means quiet only when every source has answered.
  const notice = !news
    ? text.failedText
    : missing.length > 0
      ? `${text.missingTitle}. ${missing.join(' ')}`
      : events.length === 0 && text.none.all;
  return [
    `<h1>${escapeHtml(text.title)}</h1><p>${escapeHtml(text.lead)}</p>`,
    updated && `<p>${BOT_TEXTS[language].updated}: ${escapeHtml(updated)}</p>`,
    notice && `<p>${escapeHtml(notice)}</p>`,
    events.length > 0 && `<h2>${escapeHtml(text.eventsLabel)}</h2><ul>${events.join('')}</ul>`,
    ...sections,
    droughts.length > 0 &&
      `<h2>${escapeHtml(text.drought.title)}</h2><p>${escapeHtml(text.drought.text)}</p><ul>${droughts.join('')}</ul>`,
    enso &&
      ensoState &&
      `<h2>${escapeHtml(text.enso.title)}</h2><p>${link(enso.url, ensoState)}. ${escapeHtml(text.enso.effects[enso.phase])}</p>`,
    `<p>${escapeHtml(text.notWarning)}</p><p>${escapeHtml(text.sources)}</p>`,
    // Their license asks for it.
    `<p>${escapeHtml(text.gdacs.lead)} ${link('https://www.gdacs.org/', 'GDACS')}, ${escapeHtml(text.gdacs.license)} ${link(GDACS_LICENSE_URL, 'CC BY 4.0')}. ${escapeHtml(text.gdacs.changes)}</p>`
  ]
    .filter(Boolean)
    .join('');
}
