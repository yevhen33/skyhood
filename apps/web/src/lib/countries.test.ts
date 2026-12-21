import { en } from '../i18n/messages/en';
import { enPages } from '../i18n/messages/en.pages';
import { formatArea, formatCountries } from './countries';
import { REGIONS, regionOf } from './regions';

const andMore = (list: string, count: number) => `${list} and ${count} more`;
const regionNames = enPages.news.regions;

describe('formatCountries', () => {
  it('names up to three countries in the given language', () => {
    expect(formatCountries(['IN'], 'en', andMore)).toBe('India');
    expect(formatCountries(['UA', 'PL', 'RO', 'MD'], 'uk', andMore)).toBe(
      'Україна, Польща, Румунія and 1 more'
    );
  });
});

describe('formatArea', () => {
  it('names a few countries by name', () => {
    expect(formatArea(['BR', 'BO'], en.locale, regionNames, andMore)).toBe('Brazil, Bolivia');
  });

  it('names more countries by region, the largest share first', () => {
    const europe = ['ES', 'PT', 'IT', 'GR', 'FR', 'DE', 'UA', 'PL', 'SE', 'MA'];
    expect(formatArea(europe, en.locale, regionNames, andMore)).toBe(
      'Southern Europe, Western Europe, Eastern Europe and 2 more'
    );
    expect(formatArea(['AO', 'CD', 'CG', 'CM'], en.locale, regionNames, andMore)).toBe(
      'Central Africa'
    );
  });

  it('falls back to countries when none has a region', () => {
    expect(formatArea(['AQ', 'XK', 'XX', 'ZZ'], 'en', regionNames, andMore)).toContain(
      'Antarctica'
    );
  });
});

describe('REGIONS', () => {
  it('puts each country in one region', () => {
    const codes = Object.values(REGIONS).flatMap(list => list.split(' '));
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.every(code => /^[A-Z]{2}$/.test(code))).toBe(true);
    expect(regionOf('UA')).toBe('easternEurope');
    expect(regionOf('TW')).toBe('easternAsia');
    expect(regionOf('MX')).toBe('centralAmerica');
  });
});
