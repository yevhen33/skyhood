import { makeNewsResponse } from '../test/fixtures';
import { distanceKm, eventsInReach } from './nearby';
import type { NewsEvent } from './newsSchema';

const KYIV = { latitude: 50.45, longitude: 30.52 };

describe('distanceKm', () => {
  it.each([
    ['Lviv', 49.84, 24.03, 468],
    ['New York', 40.71, -74.01, 7500],
    ['itself', 50.45, 30.52, 0]
  ])('from Kyiv to %s', (_, latitude, longitude, expected) => {
    const distance = distanceKm(KYIV, { latitude, longitude });
    expect(Math.abs(distance - expected)).toBeLessThanOrEqual(expected * 0.01);
  });

  it('takes the short way across the date line', () => {
    const distance = distanceKm({ latitude: 0, longitude: 179 }, { latitude: 0, longitude: -179 });
    expect(distance).toBeCloseTo(222.4, 0);
  });
});

describe('eventsInReach', () => {
  /** One degree of latitude is 111.2 km. */
  const eventAt = (type: NewsEvent['type'], isMajor: boolean, km: number): NewsEvent => {
    const event = makeNewsResponse().events.find(item => item.type === type);
    if (!event) throw new Error(`No ${type} in the fixture`);
    return { ...event, isMajor, latitude: km / 111.195, longitude: 0 };
  };

  it.each<[NewsEvent['type'], boolean, number]>([
    ['earthquake', false, 300],
    ['earthquake', true, 700],
    ['storm', false, 500],
    ['storm', true, 800],
    ['flood', false, 300],
    ['flood', true, 500],
    ['wildfire', false, 200],
    ['wildfire', true, 400],
    ['volcano', false, 150]
  ])('%s (major: %s) reaches %d km', (type, isMajor, km) => {
    const here = { latitude: 0, longitude: 0 };
    const events = [eventAt(type, isMajor, km - 1), eventAt(type, isMajor, km + 1)];
    expect(eventsInReach(events, here).map(({ event }) => event)).toEqual([events[0]]);
  });
});
