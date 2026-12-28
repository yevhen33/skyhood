import { formatHour, parseHour, rainFileUrl, readRain } from './rainFile';

it('takes an hour from the file of the next one, also over midnight', () => {
  const folder = 'https://openmeteo.s3.amazonaws.com/data_spatial/ecmwf_ifs/2026/12/24/0600Z';
  expect(rainFileUrl('2026-12-24T06', '2026-12-24T14')).toBe(`${folder}/2026-12-24T1500.om`);
  expect(rainFileUrl('2026-12-24T06', '2026-12-24T23')).toBe(`${folder}/2026-12-25T0000.om`);
  expect(formatHour(parseHour('2026-12-24T14'))).toBe('2026-12-24T14');
});

it('never downloads a whole file when the storage ignores the range', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('everything', { status: 200 }));
  await expect(
    readRain('https://example.com/a.om', { start: 0, end: 1 }, AbortSignal.timeout(1000))
  ).rejects.toThrow('Status 200');
});

it('keeps the GPL reader out of the code that browsers get', () => {
  const sources = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
    query: '?raw',
    import: 'default',
    eager: true
  });
  const importing = (name: RegExp) =>
    Object.keys(sources).filter(file => name.test(sources[file] ?? ''));
  expect(importing(/from '@openmeteo\//)).toEqual(['/src/lib/rainFile.ts']);
  expect(importing(/from '.*\/rainFile(\.js)?'/)).toEqual([]);
});
