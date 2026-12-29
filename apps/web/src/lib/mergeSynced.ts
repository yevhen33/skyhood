import { MAX_FAVORITE_PLACES, type SavedPlace } from '../store/placesStore';
import type { Units } from './unitDefaults';

export interface SyncedSettings {
  places: SavedPlace[];
  units: Units;
}

/** What this device and the account had in common after the last sync. */
export interface SyncBase {
  placeIds: number[];
  /** Null before the first sync. */
  units: Units | null;
}

export interface Merged {
  /** For this device. May be longer than the account's list, so that no city is lost. */
  places: SavedPlace[];
  units: Units;
  /** For the account; null when it has all of this already. */
  upload: SyncedSettings | null;
}

const idsOf = (places: readonly SavedPlace[]): number[] => places.map(({ id }) => id);

export function hasSameIds(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

export function hasSameUnits(a: Units, b: Units): boolean {
  return (
    a.temperature === b.temperature &&
    a.windSpeed === b.windSpeed &&
    a.precipitation === b.precipitation &&
    a.pressure === b.pressure
  );
}

/**
 * Brings the changes of this device and of the others together. Compared with `base`, a city that
 * only one side has was either added there or removed on the other side.
 */
export function mergeSynced(
  base: SyncBase,
  local: SyncedSettings,
  remote: SyncedSettings | null
): Merged {
  const baseIds = new Set(base.placeIds);
  const localById = new Map(local.places.map(place => [place.id, place]));
  const remotePlaces = remote?.places ?? [];
  const remoteIds = new Set(idsOf(remotePlaces));

  const ofDevice = local.places.filter(({ id }) => remoteIds.has(id) || !baseIds.has(id));
  const ofAccount = remotePlaces.filter(({ id }) => localById.has(id) || !baseIds.has(id));

  // The order of the side that has changed it. Of both: of this device, which was used last.
  const isRemoteAsBefore = hasSameIds(idsOf(remotePlaces), base.placeIds);
  const isReorderedHere = !hasSameIds(
    base.placeIds.filter(id => localById.has(id)),
    idsOf(local.places).filter(id => baseIds.has(id))
  );
  const [first, second] =
    isRemoteAsBefore || isReorderedHere ? [ofDevice, ofAccount] : [ofAccount, ofDevice];
  const firstIds = new Set(idsOf(first));
  const places = [...first, ...second.filter(({ id }) => !firstIds.has(id))].map(
    // The copy of this device knows the names in more languages.
    place => localById.get(place.id) ?? place
  );

  // A list that is too long pushes no city out of the account: the rest waits here for a free place.
  const accountIds = new Set(
    [...idsOf(ofAccount), ...idsOf(places).filter(id => !remoteIds.has(id))].slice(
      0,
      MAX_FAVORITE_PLACES
    )
  );
  const uploaded = places.filter(({ id }) => accountIds.has(id));

  const isChangedHere = base.units !== null && !hasSameUnits(base.units, local.units);
  const units = remote && !isChangedHere ? remote.units : local.units;
  const isSaved =
    remote !== null &&
    hasSameIds(idsOf(uploaded), idsOf(remotePlaces)) &&
    hasSameUnits(units, remote.units);
  return { places, units, upload: isSaved ? null : { places: uploaded, units } };
}
