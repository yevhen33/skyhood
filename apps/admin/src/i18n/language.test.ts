import { describe, expect, it } from 'vitest';
import { pickLanguage } from './language';

describe('pickLanguage', () => {
  it.each([
    ['uk-UA,uk;q=0.9,en;q=0.8', 'uk'],
    ['ru-RU,ru;q=0.9', 'ru'],
    ['de-DE,de;q=0.9,ru;q=0.5,en;q=0.7', 'en'],
    ['en;q=0.1, ru', 'ru'],
    ['fr', 'en'],
    ['ru;q=0, uk;q=0.2', 'uk'],
    ['', 'en']
  ])('%s → %s', (header, language) => {
    expect(pickLanguage(header)).toBe(language);
  });

  it('falls back to English without the header', () => {
    expect(pickLanguage(null)).toBe('en');
  });
});
