import * as z from 'zod/mini';
import { LANGUAGES, type Language } from '../i18n/languages';
import type { PushDevice } from '../lib/push';
import { ALERT_KINDS, type AlertKind } from '../lib/weatherAlerts';
import {
  TEMPERATURE_UNITS,
  WIND_SPEED_UNITS,
  type TemperatureUnit,
  type WindSpeedUnit
} from '../store/unitsStore';
import { HttpError } from './http';
import { getSupabase } from './supabase';

/** The same as in supabase/migrations. */
export const MAX_ALERT_PLACES = 5;

export interface AlertCity {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
}

/** How to write to the person: the app's own settings, copied for the server. */
export interface AlertReaderSettings {
  timeZone: string;
  language: Language;
  temperatureUnit: TemperatureUnit;
  windUnit: WindSpeedUnit;
}

export interface AlertSettings extends AlertReaderSettings {
  kinds: AlertKind[];
  /** "22:00". The same time twice: no quiet hours. */
  quietFrom: string;
  quietTo: string;
  places: AlertCity[];
}

export interface OwnAlerts {
  /** Null: the warnings are off. */
  settings: AlertSettings | null;
  /** Addresses of the browsers that get them. */
  endpoints: string[];
}

const time = z.pipe(
  z.string(),
  z.transform((value: string) => value.slice(0, 5))
);
const settingsSchema = z.array(
  z.object({
    kinds: z.array(z.enum(ALERT_KINDS)),
    quiet_from: time,
    quiet_to: time,
    time_zone: z.string(),
    language: z.enum(LANGUAGES),
    temperature_unit: z.enum(TEMPERATURE_UNITS),
    wind_unit: z.enum(WIND_SPEED_UNITS)
  })
);
const placesSchema = z.array(
  z.object({
    place_id: z.number(),
    name: z.string(),
    latitude: z.number(),
    longitude: z.number()
  })
);
const devicesSchema = z.array(z.object({ endpoint: z.string() }));

export class AlertsError extends HttpError {
  constructor(status: number, message: string) {
    super(status, message);
    this.name = 'AlertsError';
  }
}

interface Result {
  data: unknown;
  error: { message: string } | null;
  status: number;
}

function unwrap({ data, error, status }: Result): unknown {
  if (error) throw new AlertsError(status, error.message);
  return data;
}

export async function loadAlerts(me: string): Promise<OwnAlerts> {
  const supabase = await getSupabase();
  const [settings, places, devices] = await Promise.all([
    supabase
      .from('weather_alerts')
      .select('kinds,quiet_from,quiet_to,time_zone,language,temperature_unit,wind_unit')
      .eq('user_id', me),
    supabase
      .from('alert_places')
      .select('place_id,name,latitude,longitude')
      .eq('user_id', me)
      .order('name'),
    supabase.from('push_devices').select('endpoint').eq('user_id', me)
  ]);
  const [row] = settingsSchema.parse(unwrap(settings));
  const cities = placesSchema.parse(unwrap(places));
  return {
    settings: row
      ? {
          kinds: row.kinds,
          quietFrom: row.quiet_from,
          quietTo: row.quiet_to,
          timeZone: row.time_zone,
          language: row.language,
          temperatureUnit: row.temperature_unit,
          windUnit: row.wind_unit,
          places: cities.map(({ place_id: id, ...city }) => ({ id, ...city }))
        }
      : null,
    endpoints: devicesSchema.parse(unwrap(devices)).map(device => device.endpoint)
  };
}

/** Turns the warnings on if they were off. */
export async function saveAlerts(settings: AlertSettings): Promise<void> {
  const supabase = await getSupabase();
  unwrap(
    await supabase.rpc('save_weather_alerts', {
      kinds: settings.kinds,
      quiet_from: settings.quietFrom,
      quiet_to: settings.quietTo,
      time_zone: settings.timeZone,
      language: settings.language,
      temperature_unit: settings.temperatureUnit,
      wind_unit: settings.windUnit,
      places: settings.places.map(({ id, name, latitude, longitude }) => ({
        id,
        name,
        latitude,
        longitude
      }))
    })
  );
}

/** Deletes the settings, the cities and the browsers. */
export async function turnOffAlerts(me: string): Promise<void> {
  const supabase = await getSupabase();
  unwrap(await supabase.from('weather_alerts').delete().eq('user_id', me));
}

export async function addPushDevice(device: PushDevice): Promise<void> {
  const supabase = await getSupabase();
  unwrap(await supabase.rpc('add_push_device', device));
}

export async function removePushDevice(endpoint: string): Promise<void> {
  const supabase = await getSupabase();
  unwrap(await supabase.rpc('remove_push_device', { endpoint }));
}

const TEST_API_URL = '/api/push-check';
const TEST_TIMEOUT_MS = 25_000;

/** The server sends a notification to this browser, the same way as a warning. */
export async function sendTestAlert(device: PushDevice, language: Language): Promise<void> {
  const supabase = await getSupabase();
  const { data } = await supabase.auth.getSession();
  const response = await fetch(TEST_API_URL, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${data.session?.access_token ?? ''}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ ...device, language }),
    signal: AbortSignal.timeout(TEST_TIMEOUT_MS)
  });
  // 204 and nothing else: a captive portal can answer 200 with its own page.
  if (response.status !== 204) {
    throw new AlertsError(response.status, 'The test notification was not sent');
  }
}
