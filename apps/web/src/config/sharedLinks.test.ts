import { LANGUAGES } from '../i18n/languages';
import { en } from '../i18n/messages/en';
import { ru } from '../i18n/messages/ru';
import { uk } from '../i18n/messages/uk';
import { FORECAST_DAYS } from '../lib/weatherUrls';
import { LINK_TEXTS } from './sharedLinks';

const MESSAGES = { en, uk, ru };

// Search engines may see either the HTML for bots or the rendered page.
it.each(LANGUAGES)('says the same about a city to bots and in the app: %s', language => {
  const { city } = MESSAGES[language];
  const texts = LINK_TEXTS[language];
  expect(texts.cityPageTitle('Lviv')).toBe(city.pageTitle('Lviv'));
  expect(texts.cityDescription('Lviv')).toBe(city.placeDescription(FORECAST_DAYS, 'Lviv'));
});
