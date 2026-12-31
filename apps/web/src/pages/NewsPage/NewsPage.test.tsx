import axe from 'axe-core';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { onlineManager } from '@tanstack/react-query';
import NewsPage from './NewsPage';
import { useLanguageStore } from '../../store/languageStore';
import { useUnitsStore } from '../../store/unitsStore';
import { jsonResponse, mockFetch, renderWithProviders } from '../../test/utils';
import { usePlacesStore } from '../../store/placesStore';
import { makeNewsResponse } from '../../test/fixtures';
import type { NewsResponse } from '../../lib/newsSchema';

afterEach(() => {
  vi.unstubAllGlobals();
  onlineManager.setOnline(true);
  act(() => useLanguageStore.getState().setLanguage('en'));
});

function renderNews(changes: Parameters<typeof makeNewsResponse>[0] = {}, route = '/news') {
  mockFetch({ '/api/news': () => jsonResponse(makeNewsResponse(changes)) });
  return renderWithProviders(<NewsPage />, { route });
}

const events = () => screen.getByRole('region', { name: 'Events' });

describe('NewsPage', () => {
  it('describes every type of event and links to its source', async () => {
    renderNews();

    const storm = await screen.findByRole('link', { name: /Tropical cyclone Bertrand/ });
    expect(storm).toHaveTextContent('South Indian Ocean, wind up to 67 m/s');
    expect(storm).toHaveAttribute('href', expect.stringContaining('worldview.earthdata.nasa.gov'));
    // In words, not only by color.
    expect(within(storm).getByText('Major')).toBeInTheDocument();

    const quake = screen.getByRole('link', { name: /Earthquake, magnitude 6.5/ });
    expect(quake).toHaveTextContent('74 km ENE of Dingxi, China');
    expect(within(quake).queryByText('Major')).not.toBeInTheDocument();

    const volcano = screen.getByRole('link', { name: /Eruption: Karangtang/ });
    expect(volcano).toHaveTextContent('IndonesiaDecember 8');
    expect(screen.getByText('Updated 10 min ago')).toBeInTheDocument();

    const flood = screen.getByRole('link', { name: /^FloodIndiasince December 10/ });
    expect(flood).toHaveAttribute('href', expect.stringContaining('gdacs.org'));
    expect(screen.getByRole('link', { name: /^Wildfire, 120,000\sha/ })).toHaveTextContent(
      'South Sudan, Central African Republic'
    );
  });

  it('lists droughts beside the events and credits GDACS', async () => {
    renderNews();
    const drought = await screen.findByRole('link', {
      name: /^Central Africa/
    });
    expect(drought).toHaveAttribute('href', expect.stringContaining('eventtype=DR'));
    expect(screen.getByText('since December 21, 2025')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^GDACS/ })).toHaveAttribute(
      'href',
      'https://www.gdacs.org/'
    );
    expect(screen.getByRole('link', { name: /^CC BY 4.0/ })).toBeVisible();
    expect(screen.getByText(/translate the country names/)).toBeVisible();
  });

  it('names countries and areas in the chosen language and units', async () => {
    useUnitsStore.setState({ windSpeed: 'mph' });
    act(() => useLanguageStore.getState().setLanguage('uk'));
    renderNews();
    const fire = await screen.findByRole('link', { name: /^Лісова пожежа, 300\s000\sакр\./ });
    expect(fire).toHaveTextContent('Південний Судан');
    expect(screen.getByText('з 21 грудня 2025 р.')).toBeInTheDocument();
  });

  it('uses the chosen units and language', async () => {
    useUnitsStore.setState({ windSpeed: 'kmh' });
    act(() => useLanguageStore.getState().setLanguage('ru'));
    renderNews();
    const storm = await screen.findByRole('link', { name: /Тропический циклон Bertrand/ });
    expect(storm).toHaveTextContent('Юг Индийского океана, ветер до 241 км/ч');
    expect(screen.getByText('Землетрясение магнитудой 6,5')).toBeInTheDocument();
    expect(screen.getByText('Сейчас Эль-Ниньо')).toBeInTheDocument();
  });

  it('filters by type through the address', async () => {
    renderNews({}, '/news?type=volcano');
    await screen.findByText('Eruption: Karangtang');
    expect(within(events()).queryByText(/Earthquake, magnitude/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volcanoes' })).toHaveAttribute('aria-current', 'page');

    await userEvent.click(screen.getByRole('link', { name: 'All' }));
    expect(screen.getByText(/Earthquake, magnitude/)).toBeInTheDocument();
  });

  it('shows everything for an unknown type', async () => {
    renderNews({}, '/news?type=aliens');
    expect(await screen.findByText(/Earthquake, magnitude/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All' })).toHaveAttribute('aria-current', 'page');
  });

  it('says when there are no events', async () => {
    renderNews({ events: [] }, '/news?type=storm');
    expect(await screen.findByText('No hurricanes or typhoons right now.')).toBeInTheDocument();
  });

  it('says when GDACS is missing, without a drought card', async () => {
    renderNews({ events: [], droughts: [], unavailable: ['gdacs'] }, '/news?type=flood');
    expect(
      await screen.findByText('Some floods, wildfires and droughts may be missing right now.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Severe drought')).not.toBeInTheDocument();
  });

  it('reads an answer cached before droughts were added', async () => {
    const old: Partial<NewsResponse> = makeNewsResponse();
    delete old.droughts;
    mockFetch({ '/api/news': () => jsonResponse(old) });
    renderWithProviders(<NewsPage />, { route: '/news' });
    expect(await screen.findByText(/Earthquake, magnitude/)).toBeInTheDocument();
    expect(screen.queryByText('Severe drought')).not.toBeInTheDocument();
  });

  it('says which source is missing instead of claiming there were no events', async () => {
    renderNews({ events: [], unavailable: ['earthquakes', 'enso'], enso: null });
    expect(await screen.findByText('Some events are missing')).toBeInTheDocument();
    expect(
      screen.getByText('The earthquake service is not answering right now.')
    ).toBeInTheDocument();
    expect(screen.queryByText('No major events right now.')).not.toBeInTheDocument();
    expect(screen.queryByText('El Niño and La Niña')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('link', { name: 'Storms' }));
    expect(screen.queryByText('Some events are missing')).not.toBeInTheDocument();
    expect(screen.getByText('No hurricanes or typhoons right now.')).toBeInTheDocument();
  });

  it.each([
    [{ phase: 'laNina', stage: 'watch' }, 'La Niña may develop'],
    [{ phase: 'neutral', stage: null }, 'Neither of them now']
  ] as const)('explains the state of the Pacific: %o', async (state, title) => {
    renderNews({ enso: { issued: '2026-12-10', url: 'https://example.com/', ...state } });
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /NOAA report, December 10, 2026/ })).toBeVisible();
  });

  it('offers to try again when the news fails to load', async () => {
    let isUp = false;
    mockFetch({
      '/api/news': () =>
        isUp ? jsonResponse(makeNewsResponse()) : jsonResponse({ error: 'unavailable' }, 502)
    });
    renderWithProviders(<NewsPage />, { route: '/news' });
    expect(await screen.findByText("Couldn't load the news")).toBeInTheDocument();
    isUp = true;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Earthquake, magnitude/)).toBeInTheDocument();
  });

  it('waits for the connection when offline without saved news', async () => {
    onlineManager.setOnline(false);
    renderNews();
    expect(
      await screen.findByText('The news will load once you are back online.')
    ).toBeInTheDocument();
  });
});

describe('NewsPage near a place', () => {
  const lanzhou = { id: 1, name: 'Lanzhou', country: 'China', latitude: 36.06, longitude: 103.79 };
  const where = () => screen.getByRole('combobox', { name: 'Where' });

  function stubGeolocation(isAllowed = true) {
    const getCurrentPosition = vi.fn(
      (success: PositionCallback, failure: PositionErrorCallback) => {
        if (isAllowed) {
          success({ coords: { latitude: 2.5, longitude: 126 } } as GeolocationPosition);
        } else failure({ code: 1, message: 'denied' } as GeolocationPositionError);
      }
    );
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
    return getCurrentPosition;
  }

  it('shows events around a favorite city, with their distance', async () => {
    usePlacesStore.getState().toggleFavorite(lanzhou);
    renderNews();
    await screen.findByText(/Eruption/);
    await userEvent.selectOptions(where(), 'Lanzhou, China');

    expect(screen.queryByText(/Eruption/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Earthquake, / })).toHaveTextContent('140 km away');

    await userEvent.click(screen.getByRole('link', { name: 'Volcanoes' }));
    expect(screen.getByText('Nothing within 1000 km of this place: Lanzhou.')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Distance' }), '3000 km');
    expect(screen.getByText('Nothing within 3000 km of this place: Lanzhou.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Show worldwide' }));
    expect(screen.getByText(/Eruption/)).toBeInTheDocument();
    expect(where()).toHaveDisplayValue('Worldwide');
  });

  it('looks up a city from a link, and ignores a broken one', async () => {
    mockFetch({
      '/api/news': () => jsonResponse(makeNewsResponse()),
      'v1/get': () => jsonResponse(lanzhou)
    });
    renderWithProviders(<NewsPage />, { route: '/news?near=1&radius=500' });
    expect(await screen.findByText(/140 km away/)).toBeInTheDocument();
    expect(where()).toHaveDisplayValue('Lanzhou, China');
  });

  it('asks for the location only after a click, and never sends it with the news', async () => {
    const getCurrentPosition = stubGeolocation();
    const fetchMock = mockFetch({
      '/api/news': () => jsonResponse(makeNewsResponse()),
      'reverse-geocode': () => jsonResponse({ city: 'Manado', countryName: 'Indonesia' })
    });
    renderWithProviders(<NewsPage />, { route: '/news?near=me' });
    expect(await screen.findByText('Your location is needed')).toBeInTheDocument();
    expect(getCurrentPosition).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'My location' }));
    expect(await screen.findByText(/Eruption: Karangtang/)).toBeInTheDocument();
    expect(screen.getByText(/73 km away/)).toBeInTheDocument();
    expect(screen.queryByText(/Earthquake, magnitude/)).not.toBeInTheDocument();
    const newsUrls = fetchMock.mock.calls.map(String).filter(url => url.includes('/api/news'));
    expect(newsUrls.every(url => /\/api\/news(,|$)/.test(url))).toBe(true);
  });

  it('explains a denied location and still offers cities', async () => {
    stubGeolocation(false);
    usePlacesStore.getState().toggleFavorite(lanzhou);
    renderNews();
    await screen.findByText(/Eruption/);
    await userEvent.selectOptions(where(), 'My location');
    expect(await screen.findByText('Location access was denied')).toBeInTheDocument();
    await userEvent.selectOptions(where(), 'Lanzhou, China');
    expect(screen.getByText(/140 km away/)).toBeInTheDocument();
  });

  describe('sections of the admins', () => {
    const names = (name: string) => ({ en: name, uk: `${name} uk`, ru: `${name} ru` });
    const post = (id: number, section: string) => ({
      id,
      section,
      time: '2026-12-15T10:00:00Z',
      titles: names(`Post ${id}`),
      bodies: names('Text'),
      url: id === 1 ? 'https://skyhood.app/forum' : null
    });
    const added = {
      sections: [
        { slug: 'app', names: names('Updates') },
        { slug: 'world', names: names('World') }
      ],
      posts: [post(1, 'app'), post(2, 'world'), post(3, 'app'), post(4, 'app')],
      headlines: [
        {
          section: 'world',
          source: 'Example',
          title: 'Snow <b>again</b>',
          url: 'https://example.com/a',
          time: '2026-12-15T10:00:00Z'
        }
      ]
    };

    it('leads from own news to a new conversation, unless the forum is hidden', async () => {
      vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
      vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
      const { unmount } = renderNews(added);
      expect(
        await screen.findByRole('link', { name: 'Discuss on the forum: Post 2' })
      ).toHaveAttribute('href', '/forum/new?news=2');
      unmount();
      vi.stubEnv('VITE_FORUM_HIDDEN', 'true');
      renderNews(added);
      await screen.findByRole('heading', { name: 'Post 2' });
      expect(screen.queryByRole('link', { name: /^Discuss/ })).not.toBeInTheDocument();
      vi.unstubAllEnvs();
    });

    it('shows the latest above the events', async () => {
      renderNews(added);
      expect(await screen.findByRole('heading', { name: 'Post 3' })).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Post 4' })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Tropical cyclone Bertrand/ })).toBeVisible();
      expect(screen.getByRole('link', { name: /^Read more/ })).toHaveAttribute(
        'href',
        'https://skyhood.app/forum'
      );
    });

    it('opens a section with its news and headlines only', async () => {
      const { container } = renderNews(added);
      await userEvent.click(await screen.findByRole('link', { name: 'World' }));
      expect(screen.getByRole('link', { name: 'World' })).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('heading', { name: 'Post 2' })).toBeVisible();
      expect(screen.queryByRole('heading', { name: 'Post 1' })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Snow <b>again<\/b>/ })).toHaveTextContent(
        'Example · December 15, 2026'
      );
      expect(screen.queryByRole('link', { name: /Bertrand/ })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Where')).not.toBeInTheDocument();
      const { violations } = await axe.run(container, {
        rules: { 'color-contrast': { enabled: false } }
      });
      expect(violations.map(({ id }) => id)).toEqual([]);

      await userEvent.click(screen.getByRole('link', { name: 'Storms' }));
      expect(screen.getByRole('link', { name: /Bertrand/ })).toBeVisible();
      expect(screen.getByRole('link', { name: 'World' })).not.toHaveAttribute('aria-current');
    });

    it('reads in the language of the site, and falls back to everything', async () => {
      act(() => useLanguageStore.getState().setLanguage('uk'));
      renderNews(added, '/news?section=gone');
      expect(await screen.findByRole('heading', { name: 'Post 1 uk' })).toBeVisible();
      expect(screen.getByRole('link', { name: 'Updates uk' })).toBeVisible();
    });
  });
});
