// Links people share, and what messengers show under them. Dependency-free: used by the app, the
// build and the Vercel functions in api/. A messenger loads the picture and the text by itself and
// says nothing about the reader's language, so the link carries the language of the sender.
import { DEFAULT_LANGUAGE, isLanguage, type Language } from '../i18n/languages.js';
import { LANGUAGE_PARAM, localizedPath } from './languagePaths.js';

export function sharedCityPath(id: number | string, language: Language): string {
  return localizedPath(`/search/${id}`, language);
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
  /** The title of the page: what people type into a search engine. Same as `city.pageTitle` of the app. */
  cityPageTitle: (city: string) => string;
  cityDescription: (city: string) => string;
  region: string;
  population: string;
  timeZone: string;
  otherCities: string;
}

export const LINK_TEXTS: Record<Language, LinkTexts> = {
  en: {
    homeTitle: 'Weather for your location',
    homeDescription:
      'Current weather, hourly and 14-day forecasts, air quality and pollen for where you are.',
    cityTitle: city => `Weather in ${city}`,
    cityPageTitle: city => `${city} weather: tomorrow and 14-day forecast`,
    cityDescription: city =>
      `Weather in ${city} now, tomorrow and for 14 days: hourly forecast, air quality and pollen.`,
    region: 'Region',
    population: 'Population',
    timeZone: 'Time zone',
    otherCities: 'Weather in other cities'
  },
  uk: {
    homeTitle: 'Погода там, де ви',
    homeDescription:
      'Погода зараз, прогноз по годинах і на 14 днів, якість повітря, пилок і новини планети.',
    cityTitle: city => `Погода: ${city}`,
    cityPageTitle: city => `${city}: погода на завтра і 14 днів`,
    cityDescription: city =>
      `${city}: погода зараз, на завтра і на 14 днів, прогноз по годинах, якість повітря й пилок.`,
    region: 'Область',
    population: 'Населення',
    timeZone: 'Часовий пояс',
    otherCities: 'Погода в інших містах'
  },
  ru: {
    homeTitle: 'Погода там, где вы',
    homeDescription:
      'Погода сейчас, прогноз по часам и на 14 дней, качество воздуха, пыльца и новости планеты.',
    cityTitle: city => `Погода: ${city}`,
    cityPageTitle: city => `${city}: погода на завтра и 14 дней`,
    cityDescription: city =>
      `${city}: погода сейчас, на завтра и на 14 дней, прогноз по часам, качество воздуха и пыльца.`,
    region: 'Область',
    population: 'Население',
    timeZone: 'Часовой пояс',
    otherCities: 'Погода в других городах'
  }
};
