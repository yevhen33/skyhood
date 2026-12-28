import { listedCityName } from '../config/cities';
import { nearbyCities } from './nearbyCities';

const names = (place: Parameters<typeof nearbyCities>[0], count: number) =>
  nearbyCities(place, count).map(city => listedCityName(city, 'en'));

describe('nearbyCities', () => {
  it('starts with the nearest and leaves out the city itself', () => {
    const cities = names({ id: 703448, latitude: 50.45, longitude: 30.52 }, 3);
    expect(cities).toHaveLength(3);
    expect(cities).toContain('Irpin');
    expect(cities).not.toContain('Kyiv');
  });

  it('has nothing for a place far from every city', () => {
    expect(names({ latitude: -50, longitude: -130 }, 3)).toEqual([]);
  });
});
