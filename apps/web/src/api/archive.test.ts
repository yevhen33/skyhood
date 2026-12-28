import { makeArchiveResponse } from '../test/fixtures';
import { callsTo, jsonResponse, mockFetch } from '../test/utils';
import { getUsualTemperature } from './archive';

afterEach(() => vi.unstubAllGlobals());

describe('getUsualTemperature', () => {
  it('asks for all the years at once and sums them up', async () => {
    const fetchMock = mockFetch({ 'v1/archive': () => jsonResponse(makeArchiveResponse(-1)) });
    await expect(getUsualTemperature(50.45, 30.52, '2026-12-24', 'celsius')).resolves.toEqual({
      mean: -1,
      low: -1,
      high: -1
    });
    const [url, ...others] = callsTo(fetchMock, 'v1/archive');
    expect(others).toEqual([]);
    for (const name of ['latitude', 'longitude', 'start_date', 'end_date', 'timezone']) {
      expect(url?.searchParams.get(name)?.split(','), name).toHaveLength(30);
    }
    expect(url?.searchParams.get('start_date')).toMatch(/^1991-12-17,.*,2020-12-17$/);
    expect(url?.searchParams.get('temperature_unit')).toBe('celsius');
  });

  it('is null where the archive has no data', async () => {
    mockFetch({ 'v1/archive': () => jsonResponse([{ daily: { temperature_2m_max: [null] } }]) });
    await expect(getUsualTemperature(0, 0, '2026-12-24', 'celsius')).resolves.toBeNull();
  });
});
