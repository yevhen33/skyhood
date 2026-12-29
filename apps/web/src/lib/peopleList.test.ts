import { findPeople, keepOrder, sortPeople } from './peopleList';

const person = (id: string, name: string | null = id, username: string | null = id) => ({
  id,
  display_name: name,
  username
});
const ids = (people: { id: string }[]) => people.map(({ id }) => id).join(' ');

describe('lists of people', () => {
  it('sorts by name in the language, with some people first', () => {
    const people = [
      person('1', 'Їжак'),
      person('2', 'Яна'),
      person('3', 'Іван'),
      person('4', 'єва')
    ];
    expect(ids(sortPeople(people, new Set(), 'uk'))).toBe('4 3 1 2');
    expect(ids(sortPeople(people, new Set(['2', '1']), 'uk'))).toBe('1 2 4 3');
  });

  it('finds by a part of the name or the username', () => {
    const people = [
      person('1', 'Анна Коваль', 'sky_ann'),
      person('2', null, 'bob'),
      person('3', '@home', null)
    ];
    expect(ids(findPeople(people, ' КОВ '))).toBe('1');
    expect(ids(findPeople(people, '@SKY'))).toBe('1');
    expect(ids(findPeople(people, 'bo'))).toBe('2');
    // "@" alone is in one name, and says nothing about usernames.
    expect(ids(findPeople(people, '@'))).toBe('3');
  });

  it('keeps an order, with new people at the end', () => {
    expect(ids(keepOrder([person('new'), person('a'), person('b')], ['b', 'gone', 'a']))).toBe(
      'b a new'
    );
  });
});
