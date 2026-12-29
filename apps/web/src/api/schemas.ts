import * as z from 'zod/mini';

export { newsResponseSchema } from '../lib/newsSchema.js';
export { rainMapResponseSchema } from '../lib/rainMapSchema.js';
export { spaceWeatherResponseSchema } from '../lib/spaceWeatherSchema.js';

/*
 * Runtime schemas for the raw Open-Meteo / BigDataCloud responses (only the fields we request).
 * The raw types in ./types are inferred from these, so the TS types and the runtime checks can't drift.
 * fetchJson loads this file on demand: import only types from it, or zod returns to the initial JS.
 */

const nullableNumber = z.nullable(z.number());
const nullableNumbers = z.array(nullableNumber);

export const geocodingResultSchema = z.object({
  id: z.number(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  country: z.optional(z.string()),
  country_code: z.optional(z.string()),
  admin1: z.optional(z.string()),
  timezone: z.optional(z.string())
});

const cityWeatherSchema = z.object({
  current: z.object({ temperature_2m: nullableNumber, weather_code: nullableNumber })
});
export const cityWeatherResponseSchema = z.union([z.array(cityWeatherSchema), cityWeatherSchema]);

const cityTemperatureSchema = z.object({ current: z.object({ temperature_2m: nullableNumber }) });

/** One object for a single city, an array for several. */
export const cityTemperaturesResponseSchema = z.union([
  z.array(cityTemperatureSchema),
  cityTemperatureSchema
]);

export const geocodingSearchResponseSchema = z.object({
  results: z.optional(z.array(geocodingResultSchema))
});

/** One object per period asked for. */
export const archiveResponseSchema = z.array(
  z.object({ daily: z.object({ temperature_2m_max: nullableNumbers }) })
);

// Open-Meteo returns null where a model has no data (often the last days of a long range).
export const forecastResponseSchema = z.object({
  timezone: z.string(),
  // With precipitation_unit=inch Open-Meteo switches visibility to feet and says so only here.
  current_units: z.optional(z.object({ visibility: z.optional(z.string()) })),
  current: z.object({
    time: z.string(),
    temperature_2m: nullableNumber,
    apparent_temperature: nullableNumber,
    relative_humidity_2m: nullableNumber,
    weather_code: nullableNumber,
    is_day: nullableNumber,
    wind_speed_10m: nullableNumber,
    wind_direction_10m: nullableNumber,
    precipitation_probability: nullableNumber,
    pressure_msl: nullableNumber,
    cloud_cover: nullableNumber,
    visibility: nullableNumber,
    wind_gusts_10m: nullableNumber,
    uv_index: nullableNumber,
    dew_point_2m: nullableNumber
  }),
  daily: z.object({
    time: z.array(z.string()),
    weather_code: nullableNumbers,
    temperature_2m_max: nullableNumbers,
    temperature_2m_min: nullableNumbers,
    apparent_temperature_max: nullableNumbers,
    apparent_temperature_min: nullableNumbers,
    relative_humidity_2m_max: nullableNumbers,
    relative_humidity_2m_min: nullableNumbers,
    precipitation_sum: nullableNumbers,
    precipitation_probability_max: nullableNumbers,
    wind_speed_10m_max: nullableNumbers,
    wind_gusts_10m_max: nullableNumbers,
    uv_index_max: nullableNumbers,
    // Polar day/night has no sunrise or sunset.
    sunrise: z.array(z.nullable(z.string())),
    sunset: z.array(z.nullable(z.string())),
    daylight_duration: nullableNumbers
  }),
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: nullableNumbers,
    apparent_temperature: nullableNumbers,
    precipitation_probability: nullableNumbers,
    precipitation: nullableNumbers,
    weather_code: nullableNumbers,
    wind_speed_10m: nullableNumbers,
    is_day: nullableNumbers,
    pressure_msl: nullableNumbers,
    uv_index: nullableNumbers,
    wind_gusts_10m: nullableNumbers
  })
});

export const reverseGeocodeResponseSchema = z.object({
  city: z.optional(z.string()),
  locality: z.optional(z.string()),
  principalSubdivision: z.optional(z.string()),
  countryName: z.optional(z.string())
});

export const airQualityResponseSchema = z.object({
  current: z.object({
    time: z.string(),
    european_aqi: nullableNumber,
    us_aqi: nullableNumber,
    pm2_5: nullableNumber,
    pm10: nullableNumber,
    ozone: nullableNumber,
    nitrogen_dioxide: nullableNumber,
    // Pollen is only modelled for Europe; elsewhere these are null.
    alder_pollen: nullableNumber,
    birch_pollen: nullableNumber,
    grass_pollen: nullableNumber,
    mugwort_pollen: nullableNumber,
    olive_pollen: nullableNumber,
    ragweed_pollen: nullableNumber
  }),
  hourly: z.object({
    time: z.array(z.string()),
    european_aqi: nullableNumbers,
    us_aqi: nullableNumbers
  })
});

/** Open-Meteo reports request problems as `{ "error": true, "reason": "…" }`. */
export const apiErrorBodySchema = z.object({
  error: z.literal(true),
  reason: z.optional(z.string())
});
