import type { TemperatureUnit, Units } from './unitDefaults.js';
import { en, type Messages } from '../i18n/messages/en.js';
import { formatNumber } from './format.js';

/** Unit letter shown after the degree sign; the same in every supported language. */
export const TEMPERATURE_SYMBOLS: Record<TemperatureUnit, string> = {
  celsius: 'C',
  fahrenheit: 'F'
};

const METRES_PER_SECOND: Record<Units['windSpeed'], number> = {
  ms: 1,
  kmh: 1 / 3.6,
  mph: 0.44704
};

// Forecasts come in the units on screen; the rules of the advice are in metric ones.
export function toMetresPerSecond(value: number, unit: Units['windSpeed']): number {
  return value * METRES_PER_SECOND[unit];
}

export function fromMetresPerSecond(value: number, unit: Units['windSpeed']): number {
  return value / METRES_PER_SECOND[unit];
}

export function fromCelsius(value: number, unit: TemperatureUnit): number {
  return unit === 'fahrenheit' ? (value * 9) / 5 + 32 : value;
}

export function toCelsius(value: number, unit: TemperatureUnit): number {
  return unit === 'fahrenheit' ? ((value - 32) * 5) / 9 : value;
}

const MISSING = '—';

export function formatWindSpeed(value: number | null, units: Units, t: Messages = en): string {
  if (value === null) return MISSING;
  return `${formatNumber(value, 1, t)} ${t.units.windSpeedLabels[units.windSpeed]}`;
}

export function formatPrecipitation(value: number | null, units: Units, t: Messages = en): string {
  if (value === null) return MISSING;
  // Inches need more precision: 0.04 in would otherwise show as "0".
  const digits = units.precipitation === 'inch' ? 2 : 1;
  return `${formatNumber(value, digits, t)} ${t.units.precipitationLabels[units.precipitation]}`;
}

const METRES_PER_MILE = 1609.344;

/** Visibility follows the distance system implied by the wind unit (mph → miles). */
export function formatVisibility(metres: number | null, units: Units, t: Messages = en): string {
  if (metres === null) return MISSING;
  if (units.windSpeed === 'mph') {
    return `${formatNumber(metres / METRES_PER_MILE, 1, t)} ${t.units.miles}`;
  }
  return metres < 1000
    ? `${Math.round(metres)} ${t.units.metres}`
    : `${formatNumber(metres / 1000, 1, t)} ${t.units.kilometres}`;
}

/** A distance on the map, rounded to two digits: the position of an event is no more exact. */
export function formatDistance(km: number, units: Units, t: Messages = en): string {
  const isImperial = units.windSpeed === 'mph';
  const value = isImperial ? (km * 1000) / METRES_PER_MILE : km;
  const rounded = Math.max(1, Number(value.toPrecision(2)));
  return `${formatNumber(rounded, 0, t)} ${isImperial ? t.units.miles : t.units.kilometres}`;
}

const PER_HECTOPASCAL: Record<Units['pressure'], number> = {
  hpa: 1,
  mmhg: 0.750062,
  inhg: 0.02953
};

export function formatPressure(hpa: number | null, units: Units, t: Messages = en): string {
  if (hpa === null) return MISSING;
  // A whole inch of mercury is 34 hPa: the usual weather would all look the same.
  const digits = units.pressure === 'inhg' ? 2 : 0;
  const value = formatNumber(hpa * PER_HECTOPASCAL[units.pressure], digits, t);
  return `${value} ${t.units.pressureLabels[units.pressure]}`;
}
