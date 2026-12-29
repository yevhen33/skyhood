// The words of the pages for bots that don't run JS and aren't on the pages themselves. Used by the
// build and by the Vercel function api/city-preview.ts, never by the app.
import type { Language } from '../i18n/languages.js';

interface BotTexts {
  /** "Tuesday, December 29, 15:15 local time: -1°C, light snow." Dated: the page is cached for hours. */
  now: (date: string, time: string, temperature: string, weather: string) => string;
  week: string;
  columns: { day: string; weather: string; low: string; high: string; chance: string };
  source: string;
  nearby: string;
  sections: string;
  /** Before the time of the news, in UTC. */
  updated: string;
}

export const BOT_TEXTS: Record<Language, BotTexts> = {
  en: {
    now: (date, time, temperature, weather) =>
      `${date}, ${time} local time: ${temperature}C, ${weather.toLowerCase()}.`,
    week: 'Forecast for 7 days',
    columns: {
      day: 'Day',
      weather: 'Weather',
      low: 'Lowest, °C',
      high: 'Highest, °C',
      chance: 'Chance of rain or snow'
    },
    source: 'Weather data',
    nearby: 'Nearby cities',
    sections: 'On this site',
    updated: 'Updated'
  },
  uk: {
    now: (date, time, temperature, weather) =>
      `${date}, ${time} за місцевим часом: ${temperature}C, ${weather.toLowerCase()}.`,
    week: 'Прогноз на 7 днів',
    columns: {
      day: 'День',
      weather: 'Погода',
      low: 'Мінімум, °C',
      high: 'Максимум, °C',
      chance: 'Імовірність опадів'
    },
    source: 'Дані про погоду',
    nearby: 'Міста поруч',
    sections: 'На цьому сайті',
    updated: 'Оновлено'
  },
  ru: {
    now: (date, time, temperature, weather) =>
      `${date}, ${time} по местному времени: ${temperature}C, ${weather.toLowerCase()}.`,
    week: 'Прогноз на 7 дней',
    columns: {
      day: 'День',
      weather: 'Погода',
      low: 'Минимум, °C',
      high: 'Максимум, °C',
      chance: 'Вероятность осадков'
    },
    source: 'Данные о погоде',
    nearby: 'Города рядом',
    sections: 'На этом сайте',
    updated: 'Обновлено'
  }
};
