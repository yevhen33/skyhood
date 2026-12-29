import { en, type Messages } from '../i18n/messages/en.js';

export type WeatherIconKind =
  'clear' | 'partly-cloudy' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'thunderstorm';

export interface WeatherCodeInfo {
  label: string;
  icon: WeatherIconKind;
}

type WeatherCode = keyof Messages['weatherCodes'];

// WMO weather interpretation codes, as documented at https://open-meteo.com/en/docs
// Labels live in the message dictionaries (src/i18n/messages).
const WEATHER_ICONS: Record<WeatherCode, WeatherIconKind> = {
  0: 'clear',
  1: 'clear',
  2: 'partly-cloudy',
  3: 'cloudy',
  45: 'fog',
  48: 'fog',
  51: 'drizzle',
  53: 'drizzle',
  55: 'drizzle',
  56: 'drizzle',
  57: 'drizzle',
  61: 'rain',
  63: 'rain',
  65: 'rain',
  66: 'rain',
  67: 'rain',
  71: 'snow',
  73: 'snow',
  75: 'snow',
  77: 'snow',
  80: 'rain',
  81: 'rain',
  82: 'rain',
  85: 'snow',
  86: 'snow',
  95: 'thunderstorm',
  96: 'thunderstorm',
  99: 'thunderstorm'
};

function isKnownCode(code: number): code is WeatherCode {
  return Object.hasOwn(WEATHER_ICONS, code);
}

export function describeWeatherCode(code: number | null, t: Messages = en): WeatherCodeInfo {
  if (code === null || !isKnownCode(code)) return { label: t.unknownWeather, icon: 'cloudy' };
  return { label: t.weatherCodes[code], icon: WEATHER_ICONS[code] };
}
