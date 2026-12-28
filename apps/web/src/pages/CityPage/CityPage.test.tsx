import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CityPage from './CityPage';
import { usePlacesStore } from '../../store/placesStore';
import { jsonResponse, mockFetch, renderWithProviders } from '../../test/utils';
import { kyivResult, makeForecastResponse } from '../../test/fixtures';

afterEach(() => vi.unstubAllGlobals());

describe('CityPage', () => {
  it('loads the city by id and shows its weather', async () => {
    mockFetch({
      'v1/get?id=703448': () => jsonResponse(kyivResult),
      'v1/forecast': () => jsonResponse(makeForecastResponse(14))
    });

    renderWithProviders(<CityPage />, { route: '/search/703448', path: '/search/:id' });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Weather in Kyiv' })
    ).toBeInTheDocument();
    expect(await screen.findAllByTestId('daily-item')).toHaveLength(7);
    expect(usePlacesStore.getState().recents.map(place => place.name)).toEqual(['Kyiv']);
    await waitFor(() =>
      expect(document.title).toBe('Kyiv weather: tomorrow and 14-day forecast · Skyhood')
    );
    expect(await screen.findByRole('link', { name: 'Irpin' })).toHaveAttribute(
      'href',
      '/search/707565'
    );
  });

  it('adds the city to favorites and takes it out again', async () => {
    mockFetch({
      'v1/get?id=703448': () => jsonResponse(kyivResult),
      'v1/forecast': () => jsonResponse(makeForecastResponse(14))
    });
    renderWithProviders(<CityPage />, { route: '/search/703448', path: '/search/:id' });

    const button = await screen.findByRole('button', { name: 'Favorite' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(usePlacesStore.getState().favorites).toHaveLength(1);
    await userEvent.click(button);
    expect(usePlacesStore.getState().favorites).toHaveLength(0);
  });

  it('rejects ids that are not numbers without calling the API', () => {
    const fetchMock = mockFetch({});
    renderWithProviders(<CityPage />, { route: '/search/abc', path: '/search/:id' });

    expect(screen.getByRole('alert')).toHaveTextContent(/unknown city/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows a not-found message when the API rejects the id', async () => {
    mockFetch({ 'v1/get': () => jsonResponse({ error: true }, 400) });
    renderWithProviders(<CityPage />, { route: '/search/1', path: '/search/:id' });

    expect(await screen.findByRole('alert')).toHaveTextContent(/city not found/i);
    await waitFor(() => expect(document.title).toBe('City not found · Skyhood'));
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex'
    );
  });

  it('does not call a server outage "city not found"', async () => {
    mockFetch({ 'v1/get': () => jsonResponse({}, 503) });
    renderWithProviders(<CityPage />, { route: '/search/703448', path: '/search/:id' });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/could not load this city/i);
    expect(alert).toHaveTextContent(/temporarily unavailable/i);
  });

  it('does not take a city out of search engines when we ask too often', async () => {
    mockFetch({ 'v1/get': () => jsonResponse({ error: true }, 429) });
    renderWithProviders(<CityPage />, { route: '/search/703448', path: '/search/:id' });

    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load this city/i);
    expect(document.head.querySelector('meta[name="robots"]')).toBeNull();
  });
});
