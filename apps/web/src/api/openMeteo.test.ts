import { HttpError, InvalidResponseError } from './http';
import type { HourlyForecast } from './types';
import {
  getAirQuality,
  getForecast,
  getPlaceById,
  reverseGeocode,
  searchPlaces
} from './openMeteo';
import { pressureTrend, toForecast } from '../lib/forecast';
import { AIR_QUALITY_URL, FORECAST_DAYS } from '../lib/weatherUrls';
import { jsonResponse, mockFetch } from '../test/utils';
import {
  kyivResult,
  lvivResult,
  makeAirQualityResponse,
  makeForecastResponse
} from '../test/fixtures';

afterEach(() => vi.unstubAllGlobals());

describe('searchPlaces', () => {
  it('does not call the API for queries shorter than 2 characters', async () => {
    const fetchMock = mockFetch({});
    await expect(searchPlaces(' k ')).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('maps geocoding results to places', async () => {
    const fetchMock = mockFetch({
      'geocoding-api.open-meteo.com/v1/search': () =>
        jsonResponse({ results: [kyivResult, lvivResult] })
    });

    const places = await searchPlaces('  Ky ');

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.searchParams.get('name')).toBe('Ky');
    expect(places).toEqual([
      expect.objectContaining({
        id: 703448,
        name: 'Kyiv',
        region: 'Kyiv City',
        country: 'Ukraine'
      }),
      expect.objectContaining({ id: 702550, name: 'Lviv' })
    ]);
  });

  it('returns an empty list when nothing is found', async () => {
    mockFetch({ 'v1/search': () => jsonResponse({ generationtime_ms: 0.1 }) });
    await expect(searchPlaces('zzzz')).resolves.toEqual([]);
  });
});

describe('getPlaceById', () => {
  it('fetches a single place', async () => {
    mockFetch({ 'v1/get?id=703448': () => jsonResponse(kyivResult) });
    await expect(getPlaceById(703448)).resolves.toMatchObject({ name: 'Kyiv' });
  });

  it('throws an HttpError with the status on failure', async () => {
    mockFetch({ 'v1/get': () => jsonResponse({ error: true }, 400) });
    const error = await getPlaceById(1).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(400);
  });
});

describe('reverseGeocode', () => {
  it('prefers city, then locality', async () => {
    mockFetch({
      'reverse-geocode-client': () =>
        jsonResponse({ locality: 'Podil', principalSubdivision: 'Kyiv', countryName: 'Ukraine' })
    });
    await expect(reverseGeocode(50, 30)).resolves.toEqual({
      name: 'Podil',
      region: 'Kyiv',
      country: 'Ukraine',
      latitude: 50,
      longitude: 30
    });
  });
});

describe('language', () => {
  it('asks every geocoding service for names in the UI language', async () => {
    const fetchMock = mockFetch({
      'v1/search': () => jsonResponse({ results: [kyivResult] }),
      'v1/get': () => jsonResponse(kyivResult),
      'reverse-geocode-client': () => jsonResponse({ city: 'Львов', countryName: 'Украина' })
    });

    await searchPlaces('Киев', 'ru');
    await getPlaceById(703448, 'ru');
    await reverseGeocode(49.84, 24.03, 'ru');

    const [search, get, reverse] = fetchMock.mock.calls.map(([input]) => new URL(String(input)));
    expect(search?.searchParams.get('language')).toBe('ru');
    expect(get?.searchParams.get('language')).toBe('ru');
    expect(reverse?.searchParams.get('localityLanguage')).toBe('ru');
  });

  it('defaults to English', async () => {
    const fetchMock = mockFetch({ 'v1/search': () => jsonResponse({ results: [] }) });
    await searchPlaces('Kyiv');
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.searchParams.get('language')).toBe('en');
  });

  it('leaves the name empty when the service has none, for the UI to fill in', async () => {
    mockFetch({ 'reverse-geocode-client': () => jsonResponse({ countryName: 'Ukraine' }) });
    await expect(reverseGeocode(50, 30)).resolves.toMatchObject({ name: '' });
  });
});

describe('getForecast', () => {
  it('requests metric wind speed, local timezone and the given number of days', async () => {
    const fetchMock = mockFetch({
      'api.open-meteo.com/v1/forecast': () => jsonResponse(makeForecastResponse(7))
    });

    const forecast = await getForecast({ latitude: 50.45, longitude: 30.52 }, 7);

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.searchParams.get('forecast_days')).toBe('7');
    expect(url.searchParams.get('wind_speed_unit')).toBe('ms');
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(forecast.daily).toHaveLength(7);
  });
});

describe('pressureTrend', () => {
  const hours: HourlyForecast[] = ['T00', 'T01', 'T02', 'T03'].map((suffix, i) => ({
    time: `2026-12-16${suffix}:00`,
    temperature: 0,
    feelsLike: 0,
    weatherCode: 0,
    precipitationProbability: 0,
    precipitation: 0,
    windSpeed: 0,
    isDay: true,
    uvIndex: null,
    windGusts: null,
    pressure: i === 1 ? null : 1010 + i
  }));

  it('compares the current reading with the value 3 hours earlier', () => {
    expect(pressureTrend(hours, '2026-12-16T03:15', 1014.26)).toBe(4.3);
  });

  it('returns null when there is no earlier value or no current reading', () => {
    expect(pressureTrend(hours, '2026-12-16T02:00', 1012)).toBeNull();
    expect(pressureTrend(hours, '2026-12-16T04:00', 1012)).toBeNull();
    expect(pressureTrend(hours, '2026-12-16T03:00', null)).toBeNull();
    expect(
      pressureTrend(
        hours.map(h => ({ ...h, pressure: null })),
        '2026-12-16T03:00',
        1012
      )
    ).toBeNull();
  });
});

describe('getAirQuality', () => {
  it('requests the air-quality API and keeps only the pollen types that are modelled', async () => {
    const fetchMock = mockFetch({
      'air-quality-api.open-meteo.com/v1/air-quality': () =>
        jsonResponse(makeAirQualityResponse({ birch_pollen: 12, grass_pollen: 0 }))
    });

    const air = await getAirQuality({ latitude: 50.45, longitude: 30.52 });

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.origin).toBe(new URL(AIR_QUALITY_URL).origin);
    expect(url.searchParams.get('current')).toContain('european_aqi');
    expect(air).toEqual({
      time: '2026-12-15T21:00',
      europeanAqi: 34,
      usAqi: 61,
      pm25: 12.3,
      pm10: 18.9,
      ozone: 41,
      nitrogenDioxide: 22.5,
      pollen: { birch: 12, grass: 0 },
      hourly: [
        { time: '2026-12-16T10:00', europeanAqi: 34, usAqi: 61 },
        { time: '2026-12-16T11:00', europeanAqi: 35, usAqi: 62 }
      ]
    });
  });

  it('rejects a malformed response', async () => {
    mockFetch({ 'air-quality': () => jsonResponse({ current: { time: 1 } }) });
    await expect(getAirQuality({ latitude: 1, longitude: 2 })).rejects.toBeInstanceOf(
      InvalidResponseError
    );
  });
});

describe('toForecast', () => {
  it('converts visibility to metres when Open-Meteo reports it in feet (imperial units)', () => {
    const raw = makeForecastResponse(1);
    raw.current.visibility = 10000;
    raw.current_units = { visibility: 'ft' };
    expect(toForecast(raw).current.visibility).toBeCloseTo(3048);

    raw.current_units = { visibility: 'm' };
    expect(toForecast(raw).current.visibility).toBe(10000);
  });

  it('maps the column-oriented daily data to one object per day', () => {
    const forecast = toForecast(makeForecastResponse(2));

    expect(forecast.current).toEqual({
      time: '2026-12-15T21:00',
      temperature: -2.4,
      feelsLike: -5.5,
      humidity: 94,
      weatherCode: 3,
      isDay: false,
      windSpeed: 1.8,
      windDirection: 289,
      precipitationProbability: 3,
      pressure: 1018.6,
      // 21:00 now vs 1021 hPa at 18:00 in the hourly series.
      pressureTrend: -2.4,
      cloudCover: 96,
      visibility: 12400,
      windGusts: 4.2,
      uvIndex: 0,
      dewPoint: -3.1
    });
    expect(forecast.daily[1]).toEqual({
      date: '2026-12-16',
      weatherCode: 71,
      tempMax: 0.4,
      tempMin: -4.2,
      feelsLikeMax: -3,
      feelsLikeMin: -8,
      humidityMax: 98,
      humidityMin: 80,
      precipitationSum: 1.2,
      precipitationProbability: 45,
      windSpeedMax: 2.47,
      windGustsMax: 6.1,
      uvIndexMax: 0.5,
      sunrise: '2026-12-16T07:51',
      sunset: '2026-12-16T15:54',
      daylightDuration: 8 * 3600 + 120
    });
  });

  it('takes what is reported for the past hour from the next entry, and the rest as it is', () => {
    const raw = makeForecastResponse(1);
    const count = raw.hourly.time.length;
    raw.hourly.precipitation = Array.from({ length: count }, (_, i) => i);
    raw.hourly.precipitation_probability = Array.from({ length: count }, (_, i) => i * 2);
    raw.hourly.uv_index = Array.from({ length: count }, (_, i) => i / 10);
    raw.hourly.wind_gusts_10m = Array.from({ length: count }, (_, i) => i * 3);
    raw.hourly.weather_code = Array.from({ length: count }, () => 3);
    // Clear, fog, then rain reported at 14:00 and 15:00, clear again from 15:00 on.
    raw.hourly.weather_code.splice(11, 6, 0, 45, 45, 61, 61, 0);

    const { hourly } = toForecast(raw);

    expect(hourly[13]).toMatchObject({
      time: '2026-12-15T13:00',
      temperature: 1.5,
      precipitation: 14,
      precipitationProbability: 28,
      uvIndex: 1.4,
      windGusts: 42
    });
    expect(hourly.slice(11, 17).map(hour => hour.weatherCode)).toEqual([0, 45, 61, 61, 0, 0]);
    // Nothing is known about the hour after the last entry.
    expect(hourly.at(-1)).toMatchObject({
      precipitation: null,
      precipitationProbability: null,
      uvIndex: null,
      windGusts: null,
      weatherCode: 3
    });
  });

  it('counts rain reported at midnight for the day it fell on, also in the daily values', () => {
    const raw = makeForecastResponse(3);
    const dry = raw.hourly.time.map(() => 0);
    raw.hourly.precipitation = dry.with(24, 2.5);
    raw.hourly.precipitation_probability = dry.with(24, 90);
    raw.hourly.weather_code = raw.hourly.time.map(() => 3).with(24, 61);

    const { daily } = toForecast(raw);

    expect(daily[0]).toMatchObject({
      weatherCode: 61,
      precipitationSum: 2.5,
      precipitationProbability: 90
    });
    expect(daily[1]).toMatchObject({
      weatherCode: 3,
      precipitationSum: 0,
      precipitationProbability: 0
    });
    // The hour after the last entry is unknown, so the last day keeps Open-Meteo's own values.
    expect(daily[2]).toMatchObject({ weatherCode: 71, precipitationSum: 1.2 });
  });

  it('keeps missing values as null instead of inventing zeros', () => {
    const raw = makeForecastResponse(1);
    raw.daily.precipitation_probability_max = [null];
    raw.daily.uv_index_max = [null];
    raw.daily.apparent_temperature_max = [null];
    raw.daily.temperature_2m_min = [null];
    raw.current.temperature_2m = null;

    const forecast = toForecast(raw);
    const [day] = forecast.daily;

    expect(day?.precipitationProbability).toBeNull();
    expect(day?.uvIndexMax).toBeNull();
    expect(day?.feelsLikeMax).toBeNull();
    expect(day?.tempMin).toBeNull();
    expect(forecast.current.temperature).toBeNull();
  });
});

describe('when Open-Meteo is out of reach', () => {
  const LVIV = { id: 702550, latitude: 49.84, longitude: 24.03 };
  const unreachable = () => {
    throw new TypeError('Failed to fetch');
  };
  const paths = (fetchMock: ReturnType<typeof mockFetch>) =>
    fetchMock.mock.calls.map(([url]) => String(url)).filter(url => url.startsWith('/api/'));

  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it('gets the weather of a city from our own server', async () => {
    const fetchMock = mockFetch({
      'open-meteo.com': unreachable,
      'data=forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS)),
      'data=air-quality': () => jsonResponse(makeAirQualityResponse())
    });
    expect((await getForecast(LVIV, FORECAST_DAYS)).daily).toHaveLength(FORECAST_DAYS);
    await getAirQuality(LVIV);
    expect(paths(fetchMock)).toEqual([
      '/api/city-preview?id=702550&data=forecast&temperature=celsius&windSpeed=ms&precipitation=mm',
      '/api/city-preview?id=702550&data=air-quality'
    ]);
  });

  it("never sends the person's own location there", async () => {
    const fetchMock = mockFetch({ 'open-meteo.com': unreachable });
    const here = { latitude: 49.84, longitude: 24.03 };
    await expect(getForecast(here, FORECAST_DAYS)).rejects.toThrow('Failed to fetch');
    await expect(getAirQuality(here)).rejects.toThrow('Failed to fetch');
    expect(paths(fetchMock)).toEqual([]);
  });

  it('reports the first problem when our server has no answer either', async () => {
    mockFetch({
      'open-meteo.com': unreachable,
      '/api/city-preview': () => jsonResponse({ error: 'unknown_city' }, 404)
    });
    await expect(getForecast(LVIV, FORECAST_DAYS)).rejects.toThrow('Failed to fetch');
  });

  it('does not ask our server when Open-Meteo answered with an error or took too long', async () => {
    const answered = mockFetch({ 'open-meteo.com': () => jsonResponse({}, 500) });
    await expect(getForecast(LVIV, FORECAST_DAYS)).rejects.toBeInstanceOf(HttpError);
    expect(paths(answered)).toEqual([]);

    const slow = mockFetch({
      'open-meteo.com': () => {
        throw new DOMException('The request took too long', 'TimeoutError');
      }
    });
    await expect(getForecast(LVIV, FORECAST_DAYS)).rejects.toThrow('too long');
    expect(paths(slow)).toEqual([]);
  });
});
