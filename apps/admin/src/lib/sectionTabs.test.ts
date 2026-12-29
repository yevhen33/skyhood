import { describe, expect, it } from 'vitest';
import { countSame, isSectionTab, parseSectionNames } from './sectionTabs';

function form(en: string, uk: string, ru: string): FormData {
  const data = new FormData();
  data.set('name-en', en);
  data.set('name-uk', uk);
  data.set('name-ru', ru);
  return data;
}

describe('sections of the forum', () => {
  it('reads the names in every language', () => {
    expect(parseSectionNames(form(' Parties ', 'Вечірки', 'Вечеринки'))).toEqual({
      en: 'Parties',
      uk: 'Вечірки',
      ru: 'Вечеринки'
    });
  });

  it.each([
    ['a missing one', form('Parties', '', 'Вечеринки')],
    ['a short one', form('P', 'Вечірки', 'Вечеринки')],
    ['a long one', form('P'.repeat(41), 'Вечірки', 'Вечеринки')],
    ['an empty form', new FormData()]
  ])('refuses %s', (_, data) => {
    expect(parseSectionNames(data)).toBeNull();
  });

  it('counts the others with the same wish', () => {
    const all = [{ name: 'Горы' }, { name: 'горы' }, { name: 'Рыбалка' }];
    expect(countSame('Горы', all)).toBe(1);
    expect(countSame('Рыбалка', all)).toBe(0);
  });

  it('knows its tabs', () => {
    expect(isSectionTab('declined')).toBe(true);
    expect(isSectionTab('x')).toBe(false);
  });
});
