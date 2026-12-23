import { addressLanguage, localizedPath, pathLanguage, withoutLanguage } from './languagePaths';

describe('language paths', () => {
  it.each([
    ['/', '/uk'],
    ['/news', '/uk/news'],
    ['/search/702550', '/uk/search/702550']
  ])('puts a language before %s and takes it away', (path, localized) => {
    expect(localizedPath(path, 'en')).toBe(path);
    expect(localizedPath(path, 'uk')).toBe(localized);
    expect(withoutLanguage(localized)).toBe(path);
    expect(withoutLanguage(path)).toBe(path);
    expect(pathLanguage(localized)).toBe('uk');
    expect(pathLanguage(path)).toBeUndefined();
  });

  it('takes only a whole part of the address for a language', () => {
    expect(pathLanguage('/ukraine')).toBeUndefined();
    expect(withoutLanguage('/russia/news')).toBe('/russia/news');
    expect(pathLanguage('/news/uk')).toBeUndefined();
  });

  it('understands links shared in the old way', () => {
    expect(addressLanguage({ pathname: '/search/1', search: '?lang=ru' })).toBe('ru');
    expect(addressLanguage({ pathname: '/uk/search/1', search: '?lang=ru' })).toBe('uk');
    expect(addressLanguage({ pathname: '/search/1', search: '?lang=xx' })).toBeUndefined();
  });
});
