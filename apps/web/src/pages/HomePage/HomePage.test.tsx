import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HomePage from './HomePage';
import { FORECAST_DAYS } from '../../components/WeatherView/WeatherView';
import { rememberLocationAllowed } from '../../lib/geolocation';
import {
  callsTo,
  jsonResponse,
  mockFetch,
  renderWithProviders,
  stubLocation,
  stubTimeZone
} from '../../test/utils';
import { makeForecastResponse } from '../../test/fixtures';
import { useLanguageStore } from '../../store/languageStore';
import { usePlacesStore } from '../../store/placesStore';

const inLviv = (success: PositionCallback) =>
  success({ coords: { latitude: 49.84, longitude: 24.03 } } as GeolocationPosition);

const failWith =
  (code: number) =>
  (_success: PositionCallback, failure?: PositionErrorCallback | null): void =>
    failure?.({ code, message: '' } as GeolocationPositionError);

const DENIED = 1;
const TIMEOUT = 3;

function mockWeather(routes: Parameters<typeof mockFetch>[0] = {}) {
  return mockFetch({
    ...routes,
    'reverse-geocode-client': () =>
      jsonResponse({ city: 'Lviv', principalSubdivision: 'Lviv Oblast', countryName: 'Ukraine' }),
    'v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS))
  });
}

const announced = () => screen.getAllByRole('status').map(region => region.textContent);

beforeEach(() => stubTimeZone('Europe/Berlin'));
afterEach(() => vi.unstubAllGlobals());

describe('HomePage', () => {
  it('shows the weather for the location at once when the permission is there', async () => {
    stubLocation(inLviv, 'granted');
    const fetchMock = mockWeather();

    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Show 14 days' })).toBeInTheDocument();
    const forecastUrl = callsTo(fetchMock, 'v1/forecast').at(-1);
    expect(forecastUrl?.searchParams.get('latitude')).toBe('49.84');
    expect(screen.queryByRole('button', { name: 'Find my location' })).not.toBeInTheDocument();
  });

  it.each(['prompt', 'unknown'] as const)(
    'shows the city of the time zone and asks only after a click (permission: %s)',
    async permission => {
      const getCurrentPosition = vi.fn(inLviv);
      stubLocation(getCurrentPosition, permission);
      const fetchMock = mockWeather();

      renderWithProviders(<HomePage />);

      expect(await screen.findByRole('heading', { name: 'Berlin' })).toBeInTheDocument();
      expect(screen.getByText('Berlin: chosen by your time zone')).toBeVisible();
      expect(screen.getByText(/never store it on our side/)).toBeVisible();
      expect(screen.getByRole('link', { name: 'Find your city' })).toHaveAttribute(
        'href',
        '/search'
      );
      expect(getCurrentPosition).not.toHaveBeenCalled();
      expect(callsTo(fetchMock, 'reverse-geocode')).toHaveLength(0);

      await userEvent.click(screen.getByRole('button', { name: 'Find my location' }));

      expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();
      expect(getCurrentPosition).toHaveBeenCalledTimes(1);
      expect(screen.queryByText(/chosen by your time zone/)).not.toBeInTheDocument();
    }
  );

  it('keeps the weather while the browser waits for an answer, and asks once', async () => {
    const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>();
    stubLocation(getCurrentPosition, 'prompt');
    mockWeather();

    renderWithProviders(<HomePage />);
    // The notice moves into the loaded screen: wait for it.
    await screen.findByRole('heading', { name: 'Berlin' });
    await userEvent.click(screen.getByRole('button', { name: 'Find my location' }));

    const waiting = await screen.findByRole('button', { name: 'Finding…' });
    expect(waiting).toHaveFocus();
    expect(announced()).toContain('Detecting your location…');
    expect(screen.getByRole('heading', { name: 'Berlin' })).toBeInTheDocument();
    await userEvent.click(waiting);
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
  });

  it('asks without a click on the next visit if it was allowed before (Safari)', async () => {
    rememberLocationAllowed(true);
    stubLocation(inLviv, 'prompt');
    mockWeather();

    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();
  });

  it('shows the first favorite city instead of the time zone', async () => {
    usePlacesStore
      .getState()
      .toggleFavorite({ id: 1, name: 'Odesa', latitude: 46.48, longitude: 30.73 });
    stubLocation(inLviv, 'prompt');
    mockWeather();

    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('heading', { name: 'Odesa' })).toBeInTheDocument();
    expect(screen.getByText('Odesa: the first of your favorite cities')).toBeVisible();
  });

  it('follows the favorites while a favorite city stands in', async () => {
    const odesa = { id: 1, name: 'Odesa', latitude: 46.48, longitude: 30.73 };
    stubLocation(inLviv, 'prompt');
    mockWeather();

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Berlin' })).toBeInTheDocument();
    act(() => usePlacesStore.getState().toggleFavorite(odesa));
    expect(await screen.findByRole('heading', { name: 'Odesa' })).toBeInTheDocument();
    act(() => usePlacesStore.getState().toggleFavorite(odesa));
    expect(await screen.findByRole('heading', { name: 'Berlin' })).toBeInTheDocument();
  });

  it('keeps the language of the page after a switch and a refusal', async () => {
    stubLocation(failWith(DENIED), 'prompt');
    mockWeather();

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Berlin' })).toBeInTheDocument();
    act(() => useLanguageStore.setState({ language: 'uk' }));
    expect(await screen.findByRole('heading', { name: 'Берлін' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Визначити моє місце' }));

    expect(await screen.findByText('Показуємо погоду для міста Берлін.')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Берлін' })).toBeInTheDocument();
  });

  it('names the place in the language chosen while it was being found', async () => {
    stubLocation(inLviv, 'prompt');
    let answer: (response: Response) => void = () => {};
    mockWeather({
      'localityLanguage=en': () => new Promise<Response>(resolve => (answer = resolve)),
      'localityLanguage=ru': () => jsonResponse({ city: 'Львов', countryName: 'Украина' })
    });

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Berlin' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Find my location' }));
    act(() => useLanguageStore.setState({ language: 'ru' }));
    answer(jsonResponse({ city: 'Lviv', countryName: 'Ukraine' }));

    expect(await screen.findByRole('heading', { name: 'Львов' })).toBeInTheDocument();
  });

  it('shows Kyiv for a time zone without a city', async () => {
    stubTimeZone('Etc/GMT+3');
    stubLocation(inLviv, 'prompt');
    mockWeather();

    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('heading', { name: 'Kyiv' })).toBeInTheDocument();
    expect(screen.getByText('Showing weather for Kyiv')).toBeVisible();
  });

  it('explains a refusal and how to change it', async () => {
    stubLocation(failWith(DENIED), 'unknown');
    mockWeather();

    renderWithProviders(<HomePage />);
    // The notice moves into the loaded screen: wait for it.
    await screen.findByRole('heading', { name: 'Berlin' });
    await userEvent.click(screen.getByRole('button', { name: 'Find my location' }));

    expect(await screen.findByText('Showing weather for Berlin.')).toBeVisible();
    // Only the title is announced, not the buttons in the notice.
    expect(announced()).toContain('Location access was denied');
    // The prompt may only have been closed, so it can be asked again.
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();

    const help = screen.getByRole('button', { name: 'How to turn it on' });
    expect(help).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText(/turn on Location/)).not.toBeVisible();
    await userEvent.click(help);
    expect(help).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/turn on Location/)).toBeVisible();
  });

  it('names the city and explains a refusal in Russian', async () => {
    useLanguageStore.setState({ language: 'ru' });
    stubLocation(failWith(DENIED), 'denied');
    mockWeather();

    renderWithProviders(<HomePage />);

    expect(await screen.findByText('Показываем погоду для города Берлин.')).toBeVisible();
    expect(announced()).toContain('Доступ к местоположению запрещён');
    expect(await screen.findByRole('heading', { name: 'Берлин' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: '7 дней' })).toBeInTheDocument();
  });

  it('asks for the city name again in the new language after a switch', async () => {
    stubLocation(inLviv);
    const fetchMock = mockWeather({
      'localityLanguage=ru': () => jsonResponse({ city: 'Львов', countryName: 'Украина' })
    });

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();

    act(() => useLanguageStore.setState({ language: 'ru' }));

    expect(await screen.findByRole('heading', { name: 'Львов' })).toBeInTheDocument();
    // The forecast itself doesn't depend on the language and isn't fetched again.
    expect(callsTo(fetchMock, 'v1/forecast')).toHaveLength(1);
  });

  it('translates the city of the time zone after a switch, without asking', async () => {
    const getCurrentPosition = vi.fn(inLviv);
    stubLocation(getCurrentPosition, 'prompt');
    mockWeather();

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Berlin' })).toBeInTheDocument();
    act(() => useLanguageStore.setState({ language: 'uk' }));

    expect(await screen.findByRole('heading', { name: 'Берлін' })).toBeInTheDocument();
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it('still shows the forecast when reverse geocoding fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    stubLocation(inLviv);
    mockFetch({
      'reverse-geocode-client': () => jsonResponse({}, 500),
      'v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS))
    });

    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('heading', { name: 'Your location' })).toBeInTheDocument();
  });

  it('asks for the location again after a timeout', async () => {
    const getCurrentPosition = vi
      .fn<Geolocation['getCurrentPosition']>(inLviv)
      .mockImplementationOnce(failWith(TIMEOUT));
    stubLocation(getCurrentPosition);
    mockWeather();

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Berlin' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'How to turn it on' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();
    expect(screen.queryByText(/showing weather for/i)).not.toBeInTheDocument();
  });

  it('finds the location by itself when the permission is granted later', async () => {
    const getCurrentPosition = vi.fn(inLviv);
    const permission = stubLocation(getCurrentPosition, 'denied');
    mockWeather();

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Berlin' })).toBeInTheDocument();
    // Asking again can't help until the browser allows it.
    expect(await screen.findByRole('button', { name: 'How to turn it on' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(getCurrentPosition).not.toHaveBeenCalled();

    permission.state = 'granted';
    act(() => {
      permission.dispatchEvent(new Event('change'));
    });

    expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();
  });
});
