// The weather of a city in words and numbers, for bots that don't run JS: the same sentences as on the
// page itself. Not a function: Vercel skips files that start with an underscore.
import * as z from 'zod/mini';
import type { Forecast } from '../src/api/types.js';
import { forecastResponseSchema } from '../src/api/schemas.js';
import { BOT_TEXTS } from '../src/config/botTexts.js';
import { LISTED_CITIES, listedCityName } from '../src/config/cities.js';
import { localizedPath } from '../src/config/languagePaths.js';
import { escapeHtml } from '../src/config/pageHead.js';
import type { Language } from '../src/i18n/languages.js';
import { en, type Messages } from '../src/i18n/messages/en.js';
import { ru } from '../src/i18n/messages/ru.js';
import { uk } from '../src/i18n/messages/uk.js';
import { summarizeDays } from '../src/lib/daySummary.js';
import { toForecast } from '../src/lib/forecast.js';
import { formatLongDate, formatPercent, formatTemperature, formatTime } from '../src/lib/format.js';
import { nearbyCities } from '../src/lib/nearbyCities.js';
import { describeWeatherCode } from '../src/lib/weatherCode.js';
import { buildUrl, FORECAST_URL } from '../src/lib/weatherUrls.js';

export const MESSAGES: Record<Language, Messages> = { en, uk, ru };

/** A messenger or an assistant waits only a few seconds for the whole page. */
const FORECAST_TIMEOUT_MS = 3000;
const TABLE_DAYS = 7;
const NEARBY_CITIES = 6;
const DAY_SECONDS = 24 * 60 * 60;
/**
 * Open-Meteo gives 10,000 free requests a day, and visitors need them too. Bots that read all 150
 * cities in 3 languages all day long use up to 3,150 of them, and as many for the names.
 */
const FRESH_SECONDS = 4 * 60 * 60;

/** Only what the text needs: with more than 10 variables a request counts as several. */
const FIELDS = {
  current: 'temperature_2m,weather_code',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  hourly: 'weather_code,precipitation,precipitation_probability'
};

/** What wasn't asked for, so that the answer reads like the one the app gets. */
const NOT_ASKED = {
  current: {
    apparent_temperature: null,
    relative_humidity_2m: null,
    is_day: null,
    wind_speed_10m: null,
    wind_direction_10m: null,
    precipitation_probability: null,
    pressure_msl: null,
    cloud_cover: null,
    visibility: null,
    wind_gusts_10m: null,
    uv_index: null,
    dew_point_2m: null
  },
  daily: {
    apparent_temperature_max: [],
    apparent_temperature_min: [],
    relative_humidity_2m_max: [],
    relative_humidity_2m_min: [],
    precipitation_sum: [],
    wind_speed_10m_max: [],
    wind_gusts_10m_max: [],
    uv_index_max: [],
    sunrise: [],
    sunset: [],
    daylight_duration: []
  },
  hourly: {
    temperature_2m: [],
    apparent_temperature: [],
    wind_speed_10m: [],
    is_day: [],
    pressure_msl: [],
    uv_index: [],
    wind_gusts_10m: []
  }
};

const answerSchema = z.object({
  timezone: z.string(),
  utc_offset_seconds: z.number(),
  current: z.looseObject({}),
  daily: z.looseObject({}),
  hourly: z.looseObject({})
});

const listedCity = (id: number) => LISTED_CITIES.find(([listed]) => listed === id);

export const isListedCity = (id: number): boolean => listedCity(id) !== undefined;

export interface CityForecast {
  forecast: Forecast;
  /** How long the page may be kept: "tomorrow" is wrong after the city's midnight. */
  freshSeconds: number;
}

/** Null for a city that isn't in our list: anyone could ask for made-up ones. */
export async function loadCityForecast(id: number): Promise<CityForecast | null> {
  const city = listedCity(id);
  if (!city) return null;
  const url = buildUrl(FORECAST_URL, {
    latitude: city[5],
    longitude: city[6],
    ...FIELDS,
    timezone: 'auto',
    // The summary speaks of the 7 days from tomorrow on.
    forecast_days: TABLE_DAYS + 1
  });
  const response = await fetch(url, { signal: AbortSignal.timeout(FORECAST_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  const { timezone, utc_offset_seconds, current, daily, hourly } = answerSchema.parse(
    await response.json()
  );
  const forecast = toForecast(
    forecastResponseSchema.parse({
      timezone,
      current: { ...NOT_ASKED.current, ...current },
      daily: { ...NOT_ASKED.daily, ...daily },
      hourly: { ...NOT_ASKED.hourly, ...hourly }
    })
  );
  const localSeconds = Math.floor(Date.now() / 1000) + utc_offset_seconds;
  return {
    forecast,
    freshSeconds: Math.min(FRESH_SECONDS, DAY_SECONDS - (localSeconds % DAY_SECONDS))
  };
}

export function weatherText(forecast: Forecast, cityName: string, language: Language): string {
  const t = MESSAGES[language];
  const text = BOT_TEXTS[language];
  const { current, hourly } = forecast;
  const today = current.time.slice(0, 10);
  const days = forecast.daily.filter(day => day.date >= today);
  const now =
    current.temperature === null
      ? ''
      : text.now(
          formatLongDate(today, t),
          formatTime(current.time),
          formatTemperature(current.temperature),
          describeWeatherCode(current.weatherCode, t).label
        );
  const summary = summarizeDays({ days, hourly, today, cityName }, t);
  const { day, weather, low, high, chance } = text.columns;
  const row = (cells: string[], tag: 'th' | 'td') =>
    `<tr>${cells.map(cell => `<${tag}>${escapeHtml(cell)}</${tag}>`).join('')}</tr>`;
  const rows = days
    .slice(0, TABLE_DAYS)
    .map(item =>
      row(
        [
          formatLongDate(item.date, t),
          describeWeatherCode(item.weatherCode, t).label,
          formatTemperature(item.tempMin),
          formatTemperature(item.tempMax),
          formatPercent(item.precipitationProbability)
        ],
        'td'
      )
    );
  return [
    ...[now, summary].filter(Boolean).map(sentence => `<p>${escapeHtml(sentence)}</p>`),
    `<h2>${text.week}</h2>`,
    `<table>${row([day, weather, low, high, chance], 'th')}${rows.join('')}</table>`,
    `<p>${text.source}: <a href="https://open-meteo.com/">Open-Meteo.com</a></p>`
  ].join('');
}

/** Links to the closest cities of our list; empty for a city that isn't in it. */
export function nearbyLinks(id: number, language: Language): string {
  const city = listedCity(id);
  if (!city) return '';
  const links = nearbyCities({ id, latitude: city[5], longitude: city[6] }, NEARBY_CITIES).map(
    near =>
      `<li><a href="${localizedPath(`/search/${near[0]}`, language)}">${escapeHtml(listedCityName(near, language))}</a></li>`
  );
  return links.length > 0 ? `<h2>${BOT_TEXTS[language].nearby}</h2><ul>${links.join('')}</ul>` : '';
}
