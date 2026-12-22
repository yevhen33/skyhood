import { stubTimeZone } from '../../test/utils';
import { popularCities } from './popularCities';

describe('popularCities', () => {
  it('starts with Ukrainian cities in Ukraine, whatever the language', () => {
    stubTimeZone('Europe/Kiev');
    expect(popularCities('en').slice(0, 2)).toMatchObject([{ country: 'UA' }, { country: 'UA' }]);
  });

  it('starts with cities of the world elsewhere, unless the language is Ukrainian', () => {
    stubTimeZone('America/New_York');
    expect(popularCities('en')[0]?.names.en).toBe('London');
    expect(popularCities('uk')[0]?.names.uk).toBe('Київ');
  });
});
