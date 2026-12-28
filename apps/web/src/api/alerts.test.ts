import { loadAlerts, saveAlerts, type AlertSettings } from './alerts';
import { getSupabase } from './supabase';

vi.mock('./supabase', () => ({ getSupabase: vi.fn() }));

const kyiv = { id: 703448, name: 'Kyiv', latitude: 50.45, longitude: 30.52 };
const settings: AlertSettings = {
  kinds: ['storm'],
  quietFrom: '22:00',
  quietTo: '07:00',
  timeZone: 'Europe/Kyiv',
  language: 'en',
  temperatureUnit: 'celsius',
  windUnit: 'ms',
  places: [kyiv]
};
const row = {
  kinds: ['storm'],
  quiet_from: '22:00:00',
  quiet_to: '07:00:00',
  time_zone: 'Europe/Kyiv',
  language: 'en',
  temperature_unit: 'celsius',
  wind_unit: 'ms'
};

function mockClient(tables: Record<string, unknown[]>, error: { message: string } | null = null) {
  const rpc = vi.fn(async () => ({ data: null, error, status: error ? 400 : 204 }));
  vi.mocked(getSupabase).mockResolvedValue({
    rpc,
    from: (table: string) => {
      const answer = Promise.resolve({ data: tables[table] ?? [], error, status: 200 });
      return { select: () => ({ eq: () => Object.assign(answer, { order: () => answer }) }) };
    }
  } as unknown as Awaited<ReturnType<typeof getSupabase>>);
  return rpc;
}

it('loads the settings with the cities and browsers', async () => {
  const { id: place_id, ...city } = kyiv;
  mockClient({
    weather_alerts: [row],
    alert_places: [{ place_id, ...city }],
    push_devices: [{ endpoint: 'https://push.example/1' }]
  });
  expect(await loadAlerts('me')).toEqual({ settings, endpoints: ['https://push.example/1'] });
});

it('has no settings while the warnings are off', async () => {
  mockClient({});
  expect(await loadAlerts('me')).toEqual({ settings: null, endpoints: [] });
});

it('saves everything in one call, and reports a refusal', async () => {
  const rpc = mockClient({});
  await saveAlerts(settings);
  expect(rpc).toHaveBeenCalledWith('save_weather_alerts', {
    kinds: ['storm'],
    quiet_from: '22:00',
    quiet_to: '07:00',
    time_zone: 'Europe/Kyiv',
    language: 'en',
    temperature_unit: 'celsius',
    wind_unit: 'ms',
    places: [kyiv]
  });
  mockClient({}, { message: 'invalid_places' });
  await expect(saveAlerts(settings)).rejects.toMatchObject({ status: 400 });
});
