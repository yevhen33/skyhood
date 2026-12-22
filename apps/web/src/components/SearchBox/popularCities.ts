import type { Language } from '../../i18n/languages';

interface PopularCity {
  id: number;
  names: Record<Language, string>;
  /** ISO code: Intl.DisplayNames gives its name in every language. */
  country: string;
}

/** Offered to people who have no favorite or recent cities yet. */
export const POPULAR_CITIES: readonly PopularCity[] = [
  { id: 703448, names: { en: 'Kyiv', uk: 'Київ', ru: 'Киев' }, country: 'UA' },
  { id: 706483, names: { en: 'Kharkiv', uk: 'Харків', ru: 'Харьков' }, country: 'UA' },
  { id: 698740, names: { en: 'Odesa', uk: 'Одеса', ru: 'Одесса' }, country: 'UA' },
  { id: 709930, names: { en: 'Dnipro', uk: 'Дніпро', ru: 'Днепр' }, country: 'UA' },
  { id: 702550, names: { en: 'Lviv', uk: 'Львів', ru: 'Львов' }, country: 'UA' },
  { id: 756135, names: { en: 'Warsaw', uk: 'Варшава', ru: 'Варшава' }, country: 'PL' },
  { id: 2950159, names: { en: 'Berlin', uk: 'Берлін', ru: 'Берлин' }, country: 'DE' },
  { id: 2643743, names: { en: 'London', uk: 'Лондон', ru: 'Лондон' }, country: 'GB' },
  { id: 2988507, names: { en: 'Paris', uk: 'Париж', ru: 'Париж' }, country: 'FR' },
  { id: 5128581, names: { en: 'New York', uk: 'Нью-Йорк', ru: 'Нью-Йорк' }, country: 'US' }
];
