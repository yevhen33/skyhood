import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import HomePage from './HomePage';
import { FORECAST_DAYS } from '../../components/WeatherView/WeatherView';
import { callsTo, jsonResponse, mockFetch, renderWithProviders } from '../../test/utils';
import { makeForecastResponse } from '../../test/fixtures';
import { useLanguageStore } from '../../store/languageStore';

function stubGeolocation(impl: Geolocation['getCurrentPosition']) {
  vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: impl } });
}

afterEach(() => vi.unstubAllGlobals());

describe('HomePage', () => {
  it('shows the weather for the detected location', async () => {
    stubGeolocation(success =>
      success({ coords: { latitude: 49.84, longitude: 24.03 } } as GeolocationPosition)
    );
    const fetchMock = mockFetch({
      'reverse-geocode-client': () =>
        jsonResponse({ city: 'Lviv', principalSubdivision: 'Lviv Oblast', countryName: 'Ukraine' }),
      'v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS))
    });

    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Show 14 days' })).toBeInTheDocument();
    const forecastUrl = callsTo(fetchMock, 'v1/forecast').at(-1);
    expect(forecastUrl?.searchParams.get('latitude')).toBe('49.84');
  });

  it('falls back to Kyiv and explains why when location is denied', async () => {
    stubGeolocation((_success, failure) =>
      failure?.({ code: 1, message: 'denied' } as GeolocationPositionError)
    );
    mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS)) });

    renderWithProviders(<HomePage />);

    expect(await screen.findByText('Showing weather for Kyiv.')).toBeVisible();
    // Only the title is announced, not the buttons in the notice.
    const announced = screen.getAllByRole('status').map(region => region.textContent);
    expect(announced).toContain('Location access was denied');
    // The prompt may only have been closed, so it can be asked again.
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Find your city' })).toHaveAttribute('href', '/search');
    expect(await screen.findByRole('heading', { name: 'Kyiv' })).toBeInTheDocument();
  });

  it('explains the fallback in Russian and names the default city in Russian', async () => {
    useLanguageStore.setState({ language: 'ru' });
    stubGeolocation((_success, failure) =>
      failure?.({ code: 1, message: 'denied' } as GeolocationPositionError)
    );
    mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS)) });

    renderWithProviders(<HomePage />);

    expect(await screen.findByText('Показываем погоду для города Киев.')).toBeVisible();
    const announced = screen.getAllByRole('status').map(region => region.textContent);
    expect(announced).toContain('Доступ к местоположению запрещён');
    expect(await screen.findByRole('heading', { name: 'Киев' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: '7 дней' })).toBeInTheDocument();
  });

  it('asks for the city name again in the new language after a switch', async () => {
    stubGeolocation(success =>
      success({ coords: { latitude: 49.84, longitude: 24.03 } } as GeolocationPosition)
    );
    const fetchMock = mockFetch({
      'localityLanguage=ru': () => jsonResponse({ city: 'Львов', countryName: 'Украина' }),
      'reverse-geocode-client': () => jsonResponse({ city: 'Lviv', countryName: 'Ukraine' }),
      'v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS))
    });

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();

    act(() => useLanguageStore.setState({ language: 'ru' }));

    expect(await screen.findByRole('heading', { name: 'Львов' })).toBeInTheDocument();
    // The forecast itself doesn't depend on the language and isn't fetched again.
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url).includes('v1/forecast'))
    ).toHaveLength(1);
  });

  it('still shows the forecast when reverse geocoding fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    stubGeolocation(success =>
      success({ coords: { latitude: 1, longitude: 2 } } as GeolocationPosition)
    );
    mockFetch({
      'reverse-geocode-client': () => jsonResponse({}, 500),
      'v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS))
    });

    renderWithProviders(<HomePage />);

    expect(await screen.findByRole('heading', { name: 'Your location' })).toBeInTheDocument();
  });

  it('asks for the location again from the fallback notice', async () => {
    let allowed = false;
    stubGeolocation((success, failure) =>
      allowed
        ? success({ coords: { latitude: 49.84, longitude: 24.03 } } as GeolocationPosition)
        : failure?.({ code: 3, message: 'timeout' } as GeolocationPositionError)
    );
    mockFetch({
      'reverse-geocode-client': () => jsonResponse({ city: 'Lviv', countryName: 'Ukraine' }),
      'v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS))
    });

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Kyiv' })).toBeInTheDocument();

    allowed = true;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();
    expect(screen.queryByText(/showing weather for/i)).not.toBeInTheDocument();
  });

  it('retries automatically when location permission is granted later', async () => {
    let allowed = false;
    stubGeolocation((success, failure) =>
      allowed
        ? success({ coords: { latitude: 49.84, longitude: 24.03 } } as GeolocationPosition)
        : failure?.({ code: 1, message: 'denied' } as GeolocationPositionError)
    );
    const permission = Object.assign(new EventTarget(), { state: 'denied' as PermissionState });
    vi.stubGlobal('navigator', {
      ...navigator,
      permissions: { query: vi.fn().mockResolvedValue(permission) }
    });
    mockFetch({
      'reverse-geocode-client': () => jsonResponse({ city: 'Lviv', countryName: 'Ukraine' }),
      'v1/forecast': () => jsonResponse(makeForecastResponse(FORECAST_DAYS))
    });

    renderWithProviders(<HomePage />);
    expect(await screen.findByRole('heading', { name: 'Kyiv' })).toBeInTheDocument();
    // Asking again can't help until the browser allows it.
    expect(await screen.findByText(/allow location access in your browser settings/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();

    allowed = true;
    permission.state = 'granted';
    act(() => {
      permission.dispatchEvent(new Event('change'));
    });

    expect(await screen.findByRole('heading', { name: 'Lviv' })).toBeInTheDocument();
  });
});
