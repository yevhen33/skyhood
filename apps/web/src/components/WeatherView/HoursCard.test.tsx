import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { toForecast } from '../../lib/forecast';
import type { CurrentWeather, HourlyForecast } from '../../api/types';
import { makeForecastResponse } from '../../test/fixtures';
import { renderWithProviders } from '../../test/utils';
import { HoursCard } from './HoursCard';

const { current, hourly } = toForecast(makeForecastResponse(1));

function show(
  changes: Record<number, Partial<HourlyForecast>>,
  now: Partial<CurrentWeather> = {},
  minute = '10'
) {
  const hours = hourly.map((hour, index) => ({
    ...hour,
    weatherCode: 3,
    precipitationProbability: 0,
    ...changes[index]
  }));
  renderWithProviders(
    <HoursCard
      hours={hours}
      current={{ ...current, ...now }}
      localNow={`2026-12-15T00:${minute}`}
      note=""
      advice={null}
    />
  );
  return screen.getAllByRole('listitem');
}

const iconOf = (item?: HTMLElement) => item?.querySelector('svg')?.getAttribute('data-icon');

describe('HoursCard', () => {
  it('shows the higher chance of the two hours, and their rain', () => {
    const items = show({ 5: { precipitationProbability: 70, weatherCode: 61 } });
    expect(items[2]).toHaveTextContent('70% chance of precipitation');
    expect(iconOf(items[2])).toBe('rain');
    expect(iconOf(items[3])).toBe('cloudy');
  });

  it('keeps a storm in the less likely hour', () => {
    const items = show({
      4: { precipitationProbability: 40, weatherCode: 95 },
      5: { precipitationProbability: 45 }
    });
    expect(items[2]).toHaveTextContent('45%');
    expect(iconOf(items[2])).toBe('thunderstorm');
  });

  it('leaves out rain that has missed us', () => {
    const wet = { 0: { precipitationProbability: 80, weatherCode: 61 } };
    expect(show(wet, { weatherCode: 3 }, '50')[0]).not.toHaveTextContent('%');
  });

  it('shows chances from 20% on', () => {
    const items = show({
      2: { precipitationProbability: 19 },
      4: { precipitationProbability: 20 }
    });
    expect(items[1]).not.toHaveTextContent('%');
    expect(items[2]).toHaveTextContent('20%');
  });

  it('switches to the chance of rain, with the amount of the two hours', async () => {
    const items = show({
      0: { precipitation: 0 },
      1: { precipitation: 0 },
      4: { precipitation: 0.4 },
      5: { precipitation: 0.8, precipitationProbability: 70 }
    });
    await userEvent.click(screen.getByRole('radio', { name: 'Precip.' }));
    expect(items[0]).toHaveTextContent('0% chance of precipitation');
    expect(items[0]).not.toHaveTextContent('mm');
    expect(items[2]).toHaveTextContent('70% chance of precipitation');
    expect(items[2]).toHaveTextContent('1.2 mm');
  });

  it('switches to the wind with the stronger gusts of the two hours', async () => {
    const items = show(
      { 2: { windSpeed: 3.2, windGusts: 6 }, 3: { windGusts: 9 }, 4: { windSpeed: null } },
      { windSpeed: 7, windGusts: 12 }
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Wind' }));
    // The measured wind for now, as in the tiles.
    expect(items[0]).toHaveTextContent('7 m/s');
    expect(items[0]).toHaveTextContent('gusts 12');
    expect(items[1]).toHaveTextContent('3.2 m/s');
    expect(items[1]).toHaveTextContent('gusts 9');
    expect(items[2]).toHaveTextContent('—');
  });

  it('has no numbers on a dry day', () => {
    show({});
    expect(screen.getByRole('list')).not.toHaveTextContent('%');
  });

  it('shows the measured weather for now, and still the coming rain', () => {
    const items = show(
      { 1: { precipitationProbability: 80, weatherCode: 61 } },
      { weatherCode: 0, isDay: true }
    );
    expect(iconOf(items[0])).toBe('clear');
    // An old measurement from the day before: the hour knows that it's night.
    const day = 'M12 8a4';
    expect(items[0]?.querySelector('path')?.getAttribute('d')).not.toContain(day);
    expect(items[0]).toHaveTextContent('80%');
  });
});
