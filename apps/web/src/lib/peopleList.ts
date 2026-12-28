import { personName, type Person } from './peopleSchema';

/** Those in `first` come first; within both groups by name, as the language sorts it. */
export function sortPeople<P extends Person>(
  people: readonly P[],
  first: ReadonlySet<string>,
  language: string
): P[] {
  const { compare } = new Intl.Collator(language, { numeric: true });
  return people.toSorted(
    (one, two) =>
      Number(first.has(two.id)) - Number(first.has(one.id)) ||
      compare(personName(one), personName(two))
  );
}

/** By a part of the name or of the username, with or without its "@". */
export function findPeople<P extends Person>(people: readonly P[], query: string): P[] {
  const text = query.trim().toLocaleLowerCase();
  const username = text.replace(/^@/, '');
  return people.filter(
    person =>
      personName(person).toLocaleLowerCase().includes(text) ||
      (username !== '' && person.username?.toLocaleLowerCase().includes(username))
  );
}

/** The same people in the order of `ids`; anyone new goes to the end. */
export function keepOrder<P extends Person>(people: readonly P[], ids: readonly string[]): P[] {
  const places = new Map(ids.map((id, index) => [id, index]));
  const placeOf = (person: P) => places.get(person.id) ?? ids.length;
  return people.toSorted((one, two) => placeOf(one) - placeOf(two));
}
