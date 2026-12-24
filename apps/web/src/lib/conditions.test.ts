import { toForecast } from '../api/openMeteo';
import { makeForecastResponse } from '../test/fixtures';
import { conditionsAt } from './conditions';

// Measured on 2026-12-15 at 21:00.
const forecast = toForecast(makeForecastResponse(2));

it('keeps the measured weather for an hour', () => {
  for (const now of ['2026-12-15T21:00', '2026-12-15T22:00']) {
    expect(conditionsAt(forecast, now)).toEqual({ current: forecast.current, isForecast: false });
  }
});

it('then takes the hour from the forecast, without what only a measurement has', () => {
  const { current, isForecast } = conditionsAt(forecast, '2026-12-16T09:10');
  expect(isForecast).toBe(true);
  expect(current).toMatchObject({
    time: '2026-12-16T09:00',
    temperature: -0.5,
    feelsLike: -3.5,
    isDay: true,
    pressureTrend: -1.5,
    humidity: null,
    windDirection: null,
    visibility: null
  });
});

it('keeps the measured weather when the forecast has no such hour', () => {
  expect(conditionsAt(forecast, '2026-12-20T09:10').isForecast).toBe(false);
});
