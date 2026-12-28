import type { NewsResponse } from '../lib/newsSchema';
import type { RainMapResponse } from '../lib/rainMapSchema';
import type { SpaceWeatherResponse } from '../lib/spaceWeatherSchema';
import type { AirQualityResponse, ForecastResponse, GeocodingResult, Place } from '../api/types';

/** The fixtures' "now": 2026-12-15 21:10 in Kyiv, just after `current.time`. */
export const FIXTURE_NOW = new Date('2026-12-15T19:10:00Z');

export const kyivResult: GeocodingResult = {
  id: 703448,
  name: 'Kyiv',
  latitude: 50.45466,
  longitude: 30.5238,
  country: 'Ukraine',
  country_code: 'UA',
  admin1: 'Kyiv City',
  timezone: 'Europe/Kyiv'
};

export const lvivResult: GeocodingResult = {
  id: 702550,
  name: 'Lviv',
  latitude: 49.83826,
  longitude: 24.02324,
  country: 'Ukraine',
  admin1: 'Lviv Oblast',
  timezone: 'Europe/Kyiv'
};

export const kyivPlace: Place = {
  id: 703448,
  name: 'Kyiv',
  country: 'Ukraine',
  region: 'Kyiv City',
  timezone: 'Europe/Kyiv',
  latitude: 50.45466,
  longitude: 30.5238
};

export function makeForecastResponse(days = 3): ForecastResponse {
  const dates = Array.from(
    { length: days },
    (_, i) => `2026-12-${String(15 + i).padStart(2, '0')}`
  );
  const fill = <T>(value: T) => dates.map(() => value);
  const hours = dates.flatMap(date =>
    Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00`)
  );
  const fillHours = <T>(value: (index: number) => T) => hours.map((_, i) => value(i));
  return {
    timezone: 'Europe/Kyiv',
    current: {
      time: '2026-12-15T21:00',
      temperature_2m: -2.4,
      apparent_temperature: -5.5,
      relative_humidity_2m: 94,
      weather_code: 3,
      is_day: 0,
      wind_speed_10m: 1.8,
      wind_direction_10m: 289,
      precipitation_probability: 3,
      pressure_msl: 1018.6,
      cloud_cover: 96,
      visibility: 12400,
      wind_gusts_10m: 4.2,
      uv_index: 0,
      dew_point_2m: -3.1
    },
    daily: {
      time: dates,
      weather_code: fill(71),
      temperature_2m_max: fill(0.4),
      temperature_2m_min: fill(-4.2),
      apparent_temperature_max: fill(-3),
      apparent_temperature_min: fill(-8),
      relative_humidity_2m_max: fill(98),
      relative_humidity_2m_min: fill(80),
      precipitation_sum: fill(1.2),
      precipitation_probability_max: fill(45),
      wind_speed_10m_max: fill(2.47),
      wind_gusts_10m_max: fill(6.1),
      uv_index_max: fill(0.5),
      sunrise: dates.map(d => `${d}T07:51`),
      sunset: dates.map(d => `${d}T15:54`),
      // Days get 60 s shorter each day: 8 h 3 min, 8 h 2 min, …
      daylight_duration: dates.map((_, i) => 8 * 3600 + 180 - i * 60)
    },
    hourly: {
      time: hours,
      // A simple, recognisable curve: -5° at midnight rising by 0.5° per hour of the day.
      temperature_2m: fillHours(i => -5 + (i % 24) * 0.5),
      apparent_temperature: fillHours(i => -8 + (i % 24) * 0.5),
      precipitation_probability: fillHours(i => (i % 24) * 4),
      precipitation: fillHours(() => 0.1),
      weather_code: fillHours(() => 3),
      wind_speed_10m: fillHours(() => 2),
      is_day: fillHours(i => (i % 24 >= 8 && i % 24 < 16 ? 1 : 0)),
      // Falling 0.5 hPa per hour, so the 3-hour trend at any hour is -1.5 hPa.
      pressure_msl: fillHours(i => 1030 - i * 0.5),
      uv_index: fillHours(() => 0),
      wind_gusts_10m: fillHours(() => 4.2)
    }
  };
}

/** 30 years of two weeks with the same highest temperature every day. */
export function makeArchiveResponse(high: number) {
  return Array.from({ length: 30 }, () => ({
    daily: { temperature_2m_max: Array.from({ length: 15 }, () => high) }
  }));
}

export function makeAirQualityResponse(
  overrides: Partial<AirQualityResponse['current']> = {}
): AirQualityResponse {
  return {
    current: {
      time: '2026-12-15T21:00',
      european_aqi: 34,
      us_aqi: 61,
      pm2_5: 12.3,
      pm10: 18.9,
      ozone: 41,
      nitrogen_dioxide: 22.5,
      alder_pollen: null,
      birch_pollen: null,
      grass_pollen: null,
      mugwort_pollen: null,
      olive_pollen: null,
      ragweed_pollen: null,
      ...overrides
    },
    hourly: {
      time: ['2026-12-16T10:00', '2026-12-16T11:00'],
      european_aqi: [34, 35],
      us_aqi: [61, 62]
    }
  };
}

/** An answer of /api/news with one event of each type and a drought, the strongest first. */
export function makeNewsResponse(overrides: Partial<NewsResponse> = {}): NewsResponse {
  return {
    updatedAt: '2026-12-15T19:00:00.000Z',
    events: [
      {
        type: 'storm',
        id: 'EONET_26869',
        isMajor: true,
        time: '2026-12-15T12:00:00Z',
        latitude: -17.5,
        longitude: 62.3,
        url: 'https://worldview.earthdata.nasa.gov/?t=2026-12-15&e=EONET_26869,2026-12-15',
        name: 'Bertrand',
        maxWind: 66.9
      },
      {
        type: 'earthquake',
        id: 'us7000u61t',
        isMajor: false,
        time: '2026-12-13T21:13:20.947Z',
        latitude: 35.844,
        longitude: 105.37,
        url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us7000u61t',
        magnitude: 6.5,
        place: '74 km ENE of Dingxi, China'
      },
      {
        type: 'flood',
        id: 'GDACS_FL_1104121',
        isMajor: false,
        time: '2026-12-10T01:00:00.000Z',
        latitude: 11.33,
        longitude: 78.61,
        url: 'https://www.gdacs.org/report.aspx?eventid=1104121&episodeid=22&eventtype=FL',
        countries: ['IN']
      },
      {
        type: 'wildfire',
        id: 'GDACS_WF_1034469',
        isMajor: false,
        time: '2026-12-09T00:00:00.000Z',
        latitude: 7.35,
        longitude: 25.95,
        url: 'https://www.gdacs.org/report.aspx?eventid=1034469&episodeid=17&eventtype=WF',
        countries: ['SS', 'CF'],
        area: 119_738
      },
      {
        type: 'volcano',
        id: 'EONET_27010',
        isMajor: false,
        time: '2026-12-08T00:00:00Z',
        latitude: 2.781,
        longitude: 125.407,
        url: 'https://volcano.si.edu/volcano.cfm?vn=267020',
        name: 'Karangtang',
        place: 'Indonesia'
      }
    ],
    enso: {
      phase: 'elNino',
      stage: 'active',
      issued: '2026-12-10',
      url: 'https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml'
    },
    droughts: [
      {
        id: 'GDACS_DR_1018344',
        countries: ['AO', 'CD', 'CG', 'CM', 'GA', 'GQ'],
        since: '2025-12-21',
        url: 'https://www.gdacs.org/report.aspx?eventid=1018344&episodeid=31&eventtype=DR'
      }
    ],
    unavailable: [],
    ...overrides
  };
}

/** An answer of /api/space-weather: calm now, a minor storm expected tomorrow (Kyiv time). */
/** The current hour and the next day. */
export function makeRainMapResponse(): RainMapResponse {
  const start = Math.floor(FIXTURE_NOW.getTime() / 3_600_000) * 3_600_000;
  return {
    run: `${new Date(start).toISOString().slice(0, 10)}T00`,
    hours: Array.from({ length: 25 }, (_, index) =>
      new Date(start + index * 3_600_000).toISOString().slice(0, 13)
    )
  };
}

export function makeSpaceWeatherResponse(): SpaceWeatherResponse {
  const kp = [2, 2.33, 3, 2.67, 3.33, 3, 2.67, 3, 3.67, 4.67, 5.33, 4, 3, 2.67, 2.33, 2];
  const start = Date.parse('2026-12-15T00:00:00Z');
  return {
    updatedAt: '2026-12-15T19:00:00.000Z',
    kp: kp.map((value, index) => ({
      time: new Date(start + index * 3 * 60 * 60 * 1000).toISOString().replace('.000', ''),
      kp: value,
      kind: index <= 6 ? 'observed' : 'predicted'
    }))
  };
}
