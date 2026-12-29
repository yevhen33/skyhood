import {
  MAX_FAVORITE_PLACES,
  MAX_RECENT_PLACES,
  PLACES_STORAGE_KEY,
  sanitizePlaces,
  usePlacesStore,
  type SavedPlace
} from './placesStore';

const place = (id: number, name = `City ${id}`): SavedPlace => ({
  id,
  name,
  latitude: id,
  longitude: id
});

const state = () => usePlacesStore.getState();

describe('placesStore', () => {
  it('toggles favorites', () => {
    state().toggleFavorite(place(1));
    state().toggleFavorite(place(2));
    expect(state().favorites.map(p => p.id)).toEqual([1, 2]);

    state().toggleFavorite(place(1));
    expect(state().favorites.map(p => p.id)).toEqual([2]);
  });

  it('reorders favorites and ignores moves past the ends', () => {
    [1, 2, 3].forEach(id => state().toggleFavorite(place(id)));
    state().moveFavorite(3, -1);
    expect(state().favorites.map(p => p.id)).toEqual([1, 3, 2]);
    state().moveFavorite(1, -1);
    state().moveFavorite(2, 1);
    expect(state().favorites.map(p => p.id)).toEqual([1, 3, 2]);
    state().removeFavorite(3);
    expect(state().favorites.map(p => p.id)).toEqual([1, 2]);
  });

  it('puts a removed favorite back where it was', () => {
    [1, 2, 3].forEach(id => state().toggleFavorite(place(id)));
    state().removeFavorite(2);
    expect(state().lastRemoved).toMatchObject({ place: { id: 2 }, index: 1 });

    state().undoRemove();
    expect(state().favorites.map(p => p.id)).toEqual([1, 2, 3]);
    expect(state().lastRemoved).toBeNull();

    state().undoRemove();
    expect(state().favorites).toHaveLength(3);
  });

  it('does not add a city twice when it was already added again', () => {
    state().toggleFavorite(place(1));
    state().removeFavorite(1);
    state().toggleFavorite(place(1));
    state().undoRemove();
    expect(state().favorites.map(p => p.id)).toEqual([1]);
  });

  describe('a full list', () => {
    const ids = () => state().favorites.map(p => p.id);
    const full = Array.from({ length: MAX_FAVORITE_PLACES }, (_, index) => index + 1);
    beforeEach(() => full.forEach(id => state().toggleFavorite(place(id))));

    it('refuses another city instead of dropping the first', () => {
      state().toggleFavorite(place(100));
      expect(ids()).toEqual(full);
      expect(state().refused).toMatchObject({ place: { id: 100 } });
    });

    it('takes it once there is room, and forgets the refusal', () => {
      state().toggleFavorite(place(100));
      state().removeFavorite(1);
      expect(state().refused).toBeNull();
      state().toggleFavorite(place(100));
      expect(ids()).toEqual([...full.slice(1), 100]);
    });

    it('does not grow past the limit with Undo', () => {
      state().removeFavorite(1);
      state().toggleFavorite(place(100));
      state().undoRemove();
      expect(ids()).toEqual([...full.slice(1), 100]);
      expect(state()).toMatchObject({ lastRemoved: null, refused: { place: { id: 1 } } });
    });
  });

  it('can put a city back into a list that sync made longer', () => {
    const favorites = Array.from({ length: MAX_FAVORITE_PLACES + 2 }, (_, index) =>
      place(index + 1)
    );
    usePlacesStore.setState({ favorites });
    state().removeFavorite(1);
    state().undoRemove();
    expect(state().favorites).toEqual(favorites);
    expect(sanitizePlaces({ favorites }).favorites).toHaveLength(favorites.length);
    // The star on the city page too.
    state().toggleFavorite(place(1));
    state().toggleFavorite(place(1));
    expect(state().favorites).toHaveLength(favorites.length);
    expect(state()).toMatchObject({ lastRemoved: null, refused: null });
  });

  it('keeps recents newest-first, de-duplicated and capped', () => {
    for (let id = 1; id <= MAX_RECENT_PLACES + 2; id++) state().addRecent(place(id));
    state().addRecent(place(4));
    const ids = state().recents.map(p => p.id);
    expect(ids).toHaveLength(MAX_RECENT_PLACES);
    expect(ids[0]).toBe(4);
    expect(new Set(ids).size).toBe(ids.length);
    state().clearRecents();
    expect(state().recents).toEqual([]);
  });

  it('stores only the fields it needs', () => {
    state().addRecent({ ...place(1), extra: 'x' } as SavedPlace);
    const saved = JSON.parse(localStorage.getItem(PLACES_STORAGE_KEY) ?? '{}');
    expect(saved.state.recents[0]).toEqual({ id: 1, name: 'City 1', latitude: 1, longitude: 1 });
  });

  it('keeps the known names of a city that is saved again', () => {
    state().toggleFavorite(place(1));
    state().addNames([{ ...place(1), name: 'Город 1', country: 'Страна' }, place(9)], 'ru');
    state().addRecent(place(1));
    expect(state().favorites[0]?.names?.ru?.name).toBe('Город 1');
    expect(state().recents[0]?.names?.ru).toEqual({ name: 'Город 1', country: 'Страна' });
    expect(state().recents).toHaveLength(1);
  });

  it('drops malformed names', () => {
    const names = { en: { name: 'City', region: 5 }, ru: { name: 1 }, xx: { name: 'x' } };
    const { favorites } = sanitizePlaces({ favorites: [{ ...place(1), names }] });
    expect(favorites[0]?.names).toEqual({ en: { name: 'City' } });
  });

  it('drops malformed and duplicate stored entries', () => {
    expect(
      sanitizePlaces({
        favorites: [place(1), place(1), { id: 'x' }, null, place(2)],
        recents: 'nope'
      })
    ).toEqual({
      favorites: [place(1), place(2)].map(p => ({
        ...p,
        country: undefined,
        region: undefined,
        timezone: undefined,
        names: undefined
      })),
      recents: []
    });
    expect(sanitizePlaces(undefined)).toEqual({ favorites: [], recents: [] });
  });
});
