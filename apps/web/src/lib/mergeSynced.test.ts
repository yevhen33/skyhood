import { METRIC_UNITS } from '../api/openMeteo';
import type { SavedPlace } from '../store/placesStore';
import { mergeSynced } from './mergeSynced';

const F = { ...METRIC_UNITS, temperature: 'fahrenheit' as const };
const place = (id: number): SavedPlace => ({ id, name: `City ${id}`, latitude: 1, longitude: 2 });
const settings = (ids: number[], units = METRIC_UNITS) => ({ places: ids.map(place), units });
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** Ids: what both had, what this device has now, what the account has now. */
function merge(base: number[], local: number[], remote: number[] | null) {
  const { places, upload } = mergeSynced(
    { placeIds: base, units: METRIC_UNITS },
    settings(local),
    remote && settings(remote)
  );
  return { here: places.map(p => p.id), account: upload?.places.map(p => p.id) ?? null };
}

it.each([
  ['nothing changed', [1, 2], [1, 2], [1, 2], [1, 2], null],
  ['added here', [1], [1, 2], [1], [1, 2], [1, 2]],
  ['added elsewhere', [1], [1], [1, 2], [1, 2], null],
  ['removed here', [1, 2], [2], [1, 2], [2], [2]],
  ['removed elsewhere', [1, 2], [1, 2], [2], [2], null],
  ['removed on both sides', [1, 2, 3], [2, 3], [1, 3], [3], [3]],
  ['the same city added on both sides', [1], [1, 2], [1, 2], [1, 2], null],
  ['added on both sides', [1], [1, 2], [1, 3], [1, 3, 2], [1, 3, 2]],
  ['added here, removed elsewhere', [1, 2], [1, 2, 3], [2], [2, 3], [2, 3]],
  ['moved here', [1, 2, 3], [3, 1, 2], [1, 2, 3], [3, 1, 2], [3, 1, 2]],
  ['moved elsewhere', [1, 2, 3], [1, 2, 3], [3, 1, 2], [3, 1, 2], null],
  ['moved here, added elsewhere', [1, 2], [2, 1], [1, 2, 3], [2, 1, 3], [2, 1, 3]],
  ['the first copy', [], [1, 2], null, [1, 2], [1, 2]],
  ['the first sync of a second device', [], [2, 3], [1, 2], [1, 2, 3], [1, 2, 3]]
])('%s', (_name, base, local, remote, here, account) => {
  expect(merge(base, local, remote)).toEqual({ here, account });
});

it('keeps the cities that do not fit into the account on this device, until there is room', () => {
  const account = range(1, 10);
  const first = merge([], range(11, 15), account);
  expect(first).toEqual({ here: range(1, 15), account: range(1, 12) });
  // Moved to the front here, a city that waits still pushes none out of the account.
  expect(merge(range(1, 12), [15, ...range(1, 14)], range(1, 12))).toEqual({
    here: [15, ...range(1, 14)],
    account: null
  });
  expect(merge(range(1, 12), range(2, 15), range(1, 12))).toEqual({
    here: range(2, 15),
    account: range(2, 13)
  });
});

it('keeps what this device knows about a city', () => {
  const names = { uk: { name: 'Місто' } };
  const local = { places: [{ ...place(1), names }], units: METRIC_UNITS };
  const { places } = mergeSynced({ placeIds: [], units: null }, local, settings([2, 1]));
  expect(places).toEqual([place(2), { ...place(1), names }]);
});

it('takes the units of the account, unless they were changed here', () => {
  const units = (
    base: typeof F | typeof METRIC_UNITS | null,
    local: typeof F | typeof METRIC_UNITS,
    remote: typeof F | typeof METRIC_UNITS
  ) => {
    const merged = mergeSynced(
      { placeIds: [], units: base },
      settings([], local as never),
      settings([], remote as never)
    );
    return [merged.units.temperature, merged.upload?.units.temperature ?? null];
  };
  expect(units(null, METRIC_UNITS, F)).toEqual(['fahrenheit', null]);
  expect(units(METRIC_UNITS, METRIC_UNITS, F)).toEqual(['fahrenheit', null]);
  expect(units(METRIC_UNITS, F, METRIC_UNITS)).toEqual(['fahrenheit', 'fahrenheit']);
});

it('merges every unit on its own', () => {
  const here = { ...METRIC_UNITS, windSpeed: 'mph' as const };
  const { units } = mergeSynced(
    { placeIds: [], units: METRIC_UNITS },
    settings([], here as typeof METRIC_UNITS),
    settings([], F as never)
  );
  expect(units).toMatchObject({ temperature: 'fahrenheit', windSpeed: 'mph' });
});
