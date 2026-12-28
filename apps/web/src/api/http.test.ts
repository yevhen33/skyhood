import * as z from 'zod/mini';
import {
  fetchJson,
  HttpError,
  InvalidResponseError,
  isNetworkError,
  isTimeout,
  REQUEST_TIMEOUT_MS
} from './http';
import { forecastResponseSchema } from './schemas';
import { getForecast } from './openMeteo';
import { runtimeCaching } from '../config/runtimeCaching';
import { jsonResponse, mockFetch, stubHangingFetch } from '../test/utils';
import { makeForecastResponse } from '../test/fixtures';

const schema = z.object({ name: z.string(), count: z.number() });
const URL = 'https://api.example.com/data';

afterEach(() => vi.unstubAllGlobals());

async function failure(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('Expected the request to fail');
    },
    (error: unknown) => error
  );
}

describe('fetchJson', () => {
  it('returns parsed data and strips unknown fields', async () => {
    mockFetch({ 'api.example.com': () => jsonResponse({ name: 'Kyiv', count: 1, extra: true }) });
    await expect(fetchJson(URL, () => schema)).resolves.toEqual({ name: 'Kyiv', count: 1 });
  });

  it('throws HttpError for non-2xx responses', async () => {
    mockFetch({ 'api.example.com': () => jsonResponse({}, 503) });
    const error = await failure(fetchJson(URL, () => schema));
    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(503);
  });

  it('rejects a payload with the wrong shape with a user-friendly message', async () => {
    mockFetch({ 'api.example.com': () => jsonResponse({ name: 42 }) });
    const error = await failure(fetchJson(URL, () => schema));
    expect(error).toBeInstanceOf(InvalidResponseError);
    expect((error as InvalidResponseError).message).toMatch(/unexpected data/i);
    expect((error as InvalidResponseError).detail).toMatch(/name|count/);
    expect((error as InvalidResponseError).url).toBe(URL);
  });

  it('rejects a body that is not JSON (e.g. a proxy HTML page)', async () => {
    mockFetch({ 'api.example.com': () => new Response('<html>Login</html>', { status: 200 }) });
    const error = await failure(fetchJson(URL, () => schema));
    expect(error).toBeInstanceOf(InvalidResponseError);
    expect((error as InvalidResponseError).detail).toMatch(/not valid JSON/);
  });

  it('turns an Open-Meteo error body into an InvalidResponseError with the reason', async () => {
    mockFetch({
      'api.example.com': () => jsonResponse({ error: true, reason: 'Latitude must be in range' })
    });
    const error = await failure(fetchJson(URL, () => schema));
    expect(error).toBeInstanceOf(InvalidResponseError);
    expect((error as InvalidResponseError).detail).toBe('Latitude must be in range');
  });
});

describe('the time limit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    stubHangingFetch();
  });

  it('ends a request that is never answered, as a connection problem', async () => {
    const result = failure(fetchJson(URL, () => schema));
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    const error = await result;
    expect(isTimeout(error)).toBe(true);
    expect(isNetworkError(error)).toBe(true);
  });

  it('still lets the caller cancel', async () => {
    const controller = new AbortController();
    const result = failure(fetchJson(URL, () => schema, controller.signal));
    controller.abort();
    expect(await result).toMatchObject({ name: 'AbortError' });
    expect(await failure(fetchJson(URL, () => schema, controller.signal))).toMatchObject({
      name: 'AbortError'
    });
  });

  it('leaves the service worker time to answer from its cache', () => {
    const waits = runtimeCaching.map(({ options }) => options?.networkTimeoutSeconds ?? 0);
    expect(REQUEST_TIMEOUT_MS).toBeGreaterThan(Math.max(...waits) * 1000);
  });
});

describe('forecast response validation', () => {
  it('accepts a real-shaped forecast with nulls and polar-night sunrise', () => {
    const data = makeForecastResponse(2);
    const withGaps = {
      ...data,
      current: { ...data.current, temperature_2m: null },
      daily: { ...data.daily, sunrise: [null, '2026-12-16T08:01'] }
    };
    expect(forecastResponseSchema.safeParse(withGaps).success).toBe(true);
  });

  it('fails getForecast cleanly when "daily" is missing', async () => {
    const withoutDaily: Partial<ReturnType<typeof makeForecastResponse>> = makeForecastResponse(2);
    delete withoutDaily.daily;
    mockFetch({ 'v1/forecast': () => jsonResponse(withoutDaily) });
    await expect(getForecast({ latitude: 50, longitude: 30 }, 2)).rejects.toBeInstanceOf(
      InvalidResponseError
    );
  });

  it('fails getForecast cleanly when a value has the wrong type', async () => {
    const data = makeForecastResponse(2);
    mockFetch({
      'v1/forecast': () =>
        jsonResponse({ ...data, daily: { ...data.daily, temperature_2m_max: ['hot', 'cold'] } })
    });
    await expect(getForecast({ latitude: 50, longitude: 30 }, 2)).rejects.toBeInstanceOf(
      InvalidResponseError
    );
  });
});
