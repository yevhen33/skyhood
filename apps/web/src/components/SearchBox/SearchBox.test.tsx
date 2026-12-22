import { act, screen, waitFor, within } from '@testing-library/react';
import { onlineManager } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { SearchBox } from './SearchBox';
import UndoToast from '../UndoToast/UndoToast';
import { toPlace } from '../../api/openMeteo';
import { useLanguageStore } from '../../store/languageStore';
import { usePlacesStore } from '../../store/placesStore';
import { jsonResponse, mockFetch, renderWithProviders } from '../../test/utils';
import { kyivResult, lvivResult } from '../../test/fixtures';

afterEach(() => vi.unstubAllGlobals());

function renderSearch(variant: 'popover' | 'page' = 'popover') {
  return renderWithProviders(<SearchBox variant={variant} />, {
    route: '/search',
    path: '/search'
  });
}

describe('SearchBox', () => {
  it('shows matching cities after typing', async () => {
    mockFetch({ 'v1/search': () => jsonResponse({ results: [kyivResult, lvivResult] }) });
    renderSearch();

    await userEvent.type(screen.getByRole('combobox', { name: /search for a city/i }), 'Ky');

    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveTextContent('Kyiv');
    expect(options[0]).toHaveTextContent('Kyiv City, Ukraine');
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true');
  });

  it('offers popular cities until there are saved ones', async () => {
    const fetchMock = mockFetch({});
    useLanguageStore.setState({ language: 'uk' });
    renderSearch('page');

    const popular = await screen.findByRole('region', { name: 'Популярні міста' });
    const warsaw = within(popular).getByRole('link', { name: /Варшава/ });
    expect(warsaw).toHaveAttribute('href', '/search/756135');
    expect(warsaw).toHaveTextContent('Польща');
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => usePlacesStore.getState().addRecent({ ...toPlace(lvivResult), id: lvivResult.id }));
    expect(screen.queryByRole('region', { name: 'Популярні міста' })).not.toBeInTheDocument();
  });

  it('keeps the focus in the panel while favorites are edited', async () => {
    mockFetch({});
    for (const result of [kyivResult, lvivResult]) {
      usePlacesStore.getState().toggleFavorite({ ...toPlace(result), id: result.id });
    }
    renderSearch();
    await userEvent.click(screen.getByRole('combobox'));

    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('button', { name: 'Done' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus();

    await userEvent.keyboard('{Enter}');
    await userEvent.click(screen.getByRole('button', { name: /remove kyiv/i }));
    await userEvent.click(screen.getByRole('button', { name: /remove lviv/i }));
    expect(screen.getByRole('button', { name: 'My location' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: 'My location' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('does not search for a single character', async () => {
    const fetchMock = mockFetch({});
    renderSearch();

    await userEvent.type(screen.getByRole('combobox'), 'K');
    await new Promise(resolve => setTimeout(resolve, 400));

    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('supports keyboard navigation and selection', async () => {
    mockFetch({ 'v1/search': () => jsonResponse({ results: [kyivResult, lvivResult] }) });
    renderSearch();
    const input = screen.getByRole('combobox');

    await userEvent.type(input, 'Ukr');
    await screen.findAllByRole('option');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');

    const lviv = screen.getByRole('option', { name: /lviv/i });
    expect(lviv).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveAttribute('aria-activedescendant', lviv.id);

    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
  });

  it('closes the list on Escape', async () => {
    mockFetch({ 'v1/search': () => jsonResponse({ results: [kyivResult] }) });
    renderSearch();

    await userEvent.type(screen.getByRole('combobox'), 'Kyiv');
    await screen.findByRole('option');
    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('tells the user when nothing was found', async () => {
    mockFetch({ 'v1/search': () => jsonResponse({}) });
    renderSearch();

    await userEvent.type(screen.getByRole('combobox'), 'Qwzx');

    expect(await screen.findByText(/no cities found for “qwzx”/i)).toBeInTheDocument();
  });

  it('reports search errors', async () => {
    mockFetch({ 'v1/search': () => jsonResponse({}, 500) });
    renderSearch();

    await userEvent.type(screen.getByRole('combobox'), 'Kyiv');

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(/search is unavailable/i)
    );
  });

  it('does not open a stale result when Enter is pressed before the new search settles', async () => {
    mockFetch({ 'v1/search': () => jsonResponse({ results: [kyivResult] }) });
    renderSearch();
    const input = screen.getByRole('combobox');

    await userEvent.type(input, 'Ky');
    await screen.findByRole('option', { name: /kyiv/i });

    // Type more and press Enter immediately, inside the debounce window.
    await userEvent.type(input, 'xz{Enter}');

    expect(screen.queryByText('Navigated away')).not.toBeInTheDocument();
  });

  it('re-detects the location when "My location" is pressed', async () => {
    mockFetch({});
    const { queryClient } = renderSearch();
    queryClient.setQueryData(['current-place'], { place: kyivResult, fallbackReason: 'Denied.' });

    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(await screen.findByRole('button', { name: 'My location' }));

    expect(queryClient.getQueryData(['current-place'])).toBeUndefined();
    expect(await screen.findByText('Navigated away')).toBeInTheDocument();
  });

  it('explains that search needs a connection while offline', async () => {
    const fetchMock = mockFetch({ 'v1/search': () => jsonResponse({ results: [kyivResult] }) });
    act(() => onlineManager.setOnline(false));
    renderSearch();

    await userEvent.type(screen.getByRole('combobox'), 'Ky');

    expect(
      await screen.findByText(/city search needs an internet connection/i)
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('clears the text with its button', async () => {
    mockFetch({ 'v1/search': () => jsonResponse({ results: [kyivResult] }) });
    renderSearch();
    const input = screen.getByRole('combobox');
    await userEvent.type(input, 'Ky');
    await screen.findByRole('option');

    await userEvent.click(screen.getByRole('button', { name: 'Clear the text' }));

    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });
});

describe('saved cities in the search', () => {
  const kyiv = {
    id: kyivResult.id,
    name: 'Kyiv',
    country: 'Ukraine',
    latitude: 50.5,
    longitude: 30.5
  };
  const lviv = {
    id: lvivResult.id,
    name: 'Lviv',
    country: 'Ukraine',
    latitude: 49.8,
    longitude: 24
  };

  it('lists favorites and other recent cities with their temperatures', async () => {
    usePlacesStore.setState({ favorites: [kyiv], recents: [kyiv, lviv] });
    mockFetch({ 'v1/forecast': () => jsonResponse({ current: { temperature_2m: -2.4 } }) });
    renderSearch('page');

    const favorites = await screen.findByRole('region', { name: 'Favorite cities' });
    expect(within(favorites).getByRole('link', { name: /Kyiv/ })).toHaveAttribute(
      'href',
      '/search/703448'
    );
    expect(await within(favorites).findByText('-2°')).toBeInTheDocument();

    const recents = screen.getByRole('region', { name: 'Recently viewed' });
    expect(within(recents).getAllByRole('link')).toHaveLength(1);
    await userEvent.click(within(recents).getByRole('button', { name: 'Clear' }));
    expect(usePlacesStore.getState().recents).toEqual([]);
  });

  it('works without temperatures', async () => {
    usePlacesStore.setState({ favorites: [kyiv] });
    mockFetch({ 'v1/forecast': () => jsonResponse({}, 500) });
    renderSearch('page');
    expect(await screen.findByRole('link', { name: /Kyiv/ })).toBeInTheDocument();
  });

  it('reorders and removes favorites, and puts a removed one back', async () => {
    usePlacesStore.setState({ favorites: [kyiv, lviv] });
    mockFetch({
      'v1/forecast': () =>
        jsonResponse([{ current: { temperature_2m: 1 } }, { current: { temperature_2m: 3 } }])
    });
    renderWithProviders(
      <>
        <SearchBox variant="page" />
        <UndoToast />
      </>
    );
    const names = () => usePlacesStore.getState().favorites.map(place => place.name);

    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('button', { name: 'Move Kyiv up' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await userEvent.click(screen.getByRole('button', { name: 'Move Lviv up' }));
    expect(names()).toEqual(['Lviv', 'Kyiv']);
    // Moving down moves the row itself: the focus must come back to its button.
    await userEvent.click(screen.getByRole('button', { name: 'Move Lviv down' }));
    expect(names()).toEqual(['Kyiv', 'Lviv']);
    expect(screen.getByRole('button', { name: 'Move Lviv down' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Move Lviv up' }));

    await userEvent.click(screen.getByRole('button', { name: 'Remove Lviv from favorites' }));
    expect(names()).toEqual(['Kyiv']);
    expect(screen.getByRole('button', { name: 'Done' })).toHaveFocus();
    expect(screen.getByText('Lviv removed from favorites')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(names()).toEqual(['Lviv', 'Kyiv']);
    expect(screen.queryByText('Lviv removed from favorites')).not.toBeInTheDocument();
  });
});
