import * as z from 'zod/mini';
import type { SyncedSettings } from '../lib/mergeSynced';
import {
  PRECIPITATION_UNITS,
  PRESSURE_UNITS,
  TEMPERATURE_UNITS,
  WIND_SPEED_UNITS
} from '../lib/unitDefaults';
import { HttpError } from './http';
import { getSupabase } from './supabase';

/** The longest name in supabase/migrations. */
const MAX_NAME_LENGTH = 100;

export interface AccountCopy extends SyncedSettings {
  /** Goes back with the next change, so that it can't undo one from another device. */
  revision: string;
}

const text = z.nullable(z.string());
const copySchema = z.nullable(
  z.object({
    revision: z.string(),
    temperature_unit: z.enum(TEMPERATURE_UNITS),
    wind_unit: z.enum(WIND_SPEED_UNITS),
    precipitation_unit: z.enum(PRECIPITATION_UNITS),
    pressure_unit: z.enum(PRESSURE_UNITS),
    synced_places: z.array(
      z.object({
        place_id: z.number(),
        position: z.number(),
        name: z.string(),
        region: text,
        country: text,
        timezone: text,
        latitude: z.number(),
        longitude: z.number()
      })
    )
  })
);

export class SyncError extends HttpError {
  constructor(status: number, message: string) {
    super(status, message);
    this.name = 'SyncError';
  }
}

/** Another device has saved in the meantime, or has deleted the copy. */
export class SyncConflict extends Error {}

/** The copy in the account; null when there is none. */
export async function loadAccountCopy(me: string): Promise<AccountCopy | null> {
  const supabase = await getSupabase();
  // One request, so that the cities belong to the revision.
  const { data, error, status } = await supabase
    .from('synced_settings')
    .select(
      'revision,temperature_unit,wind_unit,precipitation_unit,pressure_unit,synced_places(place_id,position,name,region,country,timezone,latitude,longitude)'
    )
    .eq('user_id', me)
    .maybeSingle();
  if (error) throw new SyncError(status, 'The synced settings did not load');
  const row = copySchema.parse(data);
  return (
    row && {
      revision: row.revision,
      units: {
        temperature: row.temperature_unit,
        windSpeed: row.wind_unit,
        precipitation: row.precipitation_unit,
        pressure: row.pressure_unit
      },
      places: row.synced_places
        .sort((a, b) => a.position - b.position)
        .map(place => ({
          id: place.place_id,
          name: place.name,
          region: place.region ?? undefined,
          country: place.country ?? undefined,
          timezone: place.timezone ?? undefined,
          latitude: place.latitude,
          longitude: place.longitude
        }))
    }
  );
}

/** `revision`: of the copy that was read last, null for the first one. */
export async function saveAccountCopy(
  { places, units }: SyncedSettings,
  revision: string | null
): Promise<void> {
  const supabase = await getSupabase();
  const { error, status } = await supabase.rpc('save_synced_settings', {
    known: revision,
    new_temperature: units.temperature,
    new_wind: units.windSpeed,
    new_precipitation: units.precipitation,
    new_pressure: units.pressure,
    // Not the names in other languages: every device looks them up.
    places: places.map(({ id, name, region, country, timezone, latitude, longitude }) => ({
      id,
      name: name.slice(0, MAX_NAME_LENGTH),
      region: region?.slice(0, MAX_NAME_LENGTH),
      country: country?.slice(0, MAX_NAME_LENGTH),
      timezone,
      latitude,
      longitude
    }))
  });
  if (error && status === 409) throw new SyncConflict();
  if (error) throw new SyncError(status, 'The synced settings were not saved');
}

/** Turns the sync off on every device: they keep their cities. */
export async function deleteAccountCopy(me: string): Promise<void> {
  const supabase = await getSupabase();
  const { error, status } = await supabase.from('synced_settings').delete().eq('user_id', me);
  if (error) throw new SyncError(status, 'The synced settings were not deleted');
}
