// The weather of a city in words and numbers, for bots that don't run JS: the same sentences as on the
// page itself. Not a function: Vercel skips files that start with an underscore.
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
import { cityForecastPath } from '../src/lib/weatherUrls.js';
import { isWellKnownCity } from './_cityWeather.js';

export const MESSAGES: Record<Language, Messages> = { en, uk, ru };

/** A messenger or an assistant waits only a few seconds for the whole page. */
const FORECAST_TIMEOUT_MS = 4000;
const TABLE_DAYS = 7;
const NEARBY_CITIES = 6;
const METRIC = { temperature: 'celsius', windSpeed: 'ms', precipitation: 'mm' };

/** Through our own address, so that the CDN answers most requests. Null for a city we have no weather of. */
export async function loadCityForecast(id: number, origin: string): Promise<Forecast | null> {
  if (!isWellKnownCity(id)) return null;
  const response = await fetch(new URL(cityForecastPath(id, METRIC), origin), {
    signal: AbortSignal.timeout(FORECAST_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return toForecast(forecastResponseSchema.parse(await response.json()));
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
  const city = LISTED_CITIES.find(([listed]) => listed === id);
  if (!city) return '';
  const links = nearbyCities({ id, latitude: city[5], longitude: city[6] }, NEARBY_CITIES).map(
    near =>
      `<li><a href="${localizedPath(`/search/${near[0]}`, language)}">${escapeHtml(listedCityName(near, language))}</a></li>`
  );
  return links.length > 0 ? `<h2>${BOT_TEXTS[language].nearby}</h2><ul>${links.join('')}</ul>` : '';
}
