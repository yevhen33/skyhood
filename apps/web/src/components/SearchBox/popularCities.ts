import type { Language } from '../../i18n/languages';

interface PopularCity {
  id: number;
  names: Record<Language, string>;
  /** ISO code: Intl.DisplayNames gives its name in every language. */
  country: string;
}

const KYIV: PopularCity = {
  id: 703448,
  names: { en: 'Kyiv', uk: 'Київ', ru: 'Киев' },
  country: 'UA'
};
const WORLD: readonly PopularCity[] = [
  { id: 2643743, names: { en: 'London', uk: 'Лондон', ru: 'Лондон' }, country: 'GB' },
  { id: 2988507, names: { en: 'Paris', uk: 'Париж', ru: 'Париж' }, country: 'FR' },
  { id: 2950159, names: { en: 'Berlin', uk: 'Берлін', ru: 'Берлин' }, country: 'DE' },
  { id: 756135, names: { en: 'Warsaw', uk: 'Варшава', ru: 'Варшава' }, country: 'PL' },
  { id: 5128581, names: { en: 'New York', uk: 'Нью-Йорк', ru: 'Нью-Йорк' }, country: 'US' }
];

/** For people in Ukraine. */
export const POPULAR_IN_UKRAINE: readonly PopularCity[] = [
  KYIV,
  { id: 706483, names: { en: 'Kharkiv', uk: 'Харків', ru: 'Харьков' }, country: 'UA' },
  { id: 698740, names: { en: 'Odesa', uk: 'Одеса', ru: 'Одесса' }, country: 'UA' },
  { id: 709930, names: { en: 'Dnipro', uk: 'Дніпро', ru: 'Днепр' }, country: 'UA' },
  { id: 702550, names: { en: 'Lviv', uk: 'Львів', ru: 'Львов' }, country: 'UA' },
  ...WORLD
];

/** For everyone else. */
export const POPULAR_ELSEWHERE: readonly PopularCity[] = [
  ...WORLD,
  {
    id: 5368361,
    names: { en: 'Los Angeles', uk: 'Лос-Анджелес', ru: 'Лос-Анджелес' },
    country: 'US'
  },
  { id: 6167865, names: { en: 'Toronto', uk: 'Торонто', ru: 'Торонто' }, country: 'CA' },
  { id: 745044, names: { en: 'Istanbul', uk: 'Стамбул', ru: 'Стамбул' }, country: 'TR' },
  { id: 1850147, names: { en: 'Tokyo', uk: 'Токіо', ru: 'Токио' }, country: 'JP' },
  KYIV
];

// Browsers disagree on the name of the zone.
const UKRAINIAN_TIME_ZONES = new Set([
  'Europe/Kyiv',
  'Europe/Kiev',
  'Europe/Uzhgorod',
  'Europe/Zaporozhye',
  'Europe/Simferopol'
]);

/** Offered to people who have no favorite or recent cities yet. */
export function popularCities(language: Language): readonly PopularCity[] {
  const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();
  return language === 'uk' || UKRAINIAN_TIME_ZONES.has(timeZone)
    ? POPULAR_IN_UKRAINE
    : POPULAR_ELSEWHERE;
}
