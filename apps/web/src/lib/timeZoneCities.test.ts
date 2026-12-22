import { cityOfTimeZone } from './timeZoneCities';

describe('cityOfTimeZone', () => {
  it.each([
    ['Europe/Berlin', 'Berlin', 'DE'],
    ['America/New_York', 'New York', 'US'],
    // Browsers disagree on the name of the same zone.
    ['Europe/Kyiv', 'Kyiv', 'UA'],
    ['Europe/Kiev', 'Kyiv', 'UA'],
    ['Asia/Kolkata', 'New Delhi', 'IN'],
    // A small zone takes the city of a bigger neighbour.
    ['America/North_Dakota/Center', 'Chicago', 'US']
  ])('%s: %s, %s', (timeZone, name, country) => {
    expect(cityOfTimeZone(timeZone)).toMatchObject({ names: { en: name }, country });
  });

  it.each(['UTC', 'Etc/GMT+3', '', 'Europe'])('knows no city for "%s"', timeZone => {
    expect(cityOfTimeZone(timeZone)).toBeUndefined();
  });

  it('has complete, valid data for almost every zone of the browser', () => {
    const zones = Intl.supportedValuesOf('timeZone').filter(zone => zone.includes('/'));
    const known = zones.flatMap(zone => cityOfTimeZone(zone) ?? []);
    expect(known.length / zones.length).toBeGreaterThan(0.9);
    for (const { id, latitude, longitude, country, names } of known) {
      expect(id).toBeGreaterThan(0);
      expect(Math.abs(latitude)).toBeLessThanOrEqual(90);
      expect(Math.abs(longitude)).toBeLessThanOrEqual(180);
      expect(country).toMatch(/^[A-Z]{2}$/);
      expect(Object.values(names).every(Boolean), names.en).toBe(true);
    }
  });
});
