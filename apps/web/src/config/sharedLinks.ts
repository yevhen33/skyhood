// Links people share, and what messengers show under them. Dependency-free: used by the app, the
// build and the Vercel functions in api/. A messenger loads the picture and the text by itself and
// says nothing about the reader's language, so the link carries the language of the sender.
import { DEFAULT_LANGUAGE, isLanguage, LANGUAGES, type Language } from '../i18n/languages.js';

const LANGUAGE_PARAM = 'lang';

/** Languages whose home page has an address of its own to share, such as /uk. */
export const SHARED_HOME_LANGUAGES = LANGUAGES.filter(language => language !== DEFAULT_LANGUAGE);

/** Vercel answers "/" with index.html whatever the query is, hence the separate addresses. */
export function sharedHomePath(language: Language): string {
  return language === DEFAULT_LANGUAGE ? '/' : `/${language}`;
}

export function sharedCityPath(id: number | string, language: Language): string {
  return `/search/${id}${language === DEFAULT_LANGUAGE ? '' : `?${LANGUAGE_PARAM}=${language}`}`;
}

export function linkLanguage(params: URLSearchParams): Language {
  const language = params.get(LANGUAGE_PARAM);
  return isLanguage(language) ? language : DEFAULT_LANGUAGE;
}

/** The picture for pages without a city, drawn by scripts/generate-share-pictures.mjs. */
export function sharePicturePath(language: Language): string {
  return language === DEFAULT_LANGUAGE ? '/og-image.jpg' : `/og-image.${language}.jpg`;
}

/** The picture with the name of a city, from api/share-picture.ts. */
export function cityPicturePath(id: string, language: Language): string {
  return `/api/share-picture?id=${id}&${LANGUAGE_PARAM}=${language}`;
}

interface LinkTexts {
  homeTitle: string;
  homeDescription: string;
  cityTitle: (city: string) => string;
  cityDescription: (city: string) => string;
}

export const LINK_TEXTS: Record<Language, LinkTexts> = {
  en: {
    homeTitle: 'Weather for your location',
    homeDescription:
      'Current weather, hourly and 14-day forecasts, air quality and pollen for where you are.',
    cityTitle: city => `Weather in ${city}`,
    cityDescription: city =>
      `Current weather, hourly and 14-day forecasts and air quality for ${city}.`
  },
  uk: {
    homeTitle: 'Погода там, де ви',
    homeDescription:
      'Погода зараз, прогноз по годинах і на 14 днів, якість повітря, пилок і новини планети.',
    cityTitle: city => `Погода: ${city}`,
    cityDescription: city =>
      `${city}: погода зараз, прогноз по годинах і на 14 днів, якість повітря.`
  },
  ru: {
    homeTitle: 'Погода там, где вы',
    homeDescription:
      'Погода сейчас, прогноз по часам и на 14 дней, качество воздуха, пыльца и новости планеты.',
    cityTitle: city => `Погода: ${city}`,
    cityDescription: city =>
      `${city}: погода сейчас, прогноз по часам и на 14 дней, качество воздуха.`
  }
};
