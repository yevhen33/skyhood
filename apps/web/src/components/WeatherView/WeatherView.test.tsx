import { act, screen, waitFor, within } from '@testing-library/react';
import { focusManager, onlineManager } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { WeatherView } from './WeatherView';
import { FORECAST_REFRESH_MS } from '../../hooks/queries';
import { REQUEST_TIMEOUT_MS } from '../../api/http';
import {
  callsTo,
  jsonResponse,
  mockFetch,
  renderWithProviders,
  stubHangingFetch,
  stubPhone
} from '../../test/utils';
import { kyivPlace, makeForecastResponse, makeNewsResponse } from '../../test/fixtures';

afterEach(() => vi.unstubAllGlobals());

const stat = (label: string) => screen.getByText(label, { selector: 'dt' }).nextElementSibling;

describe('WeatherView', () => {
  it('renders current conditions, the sky, an outlook and advice', async () => {
    mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
    const { container } = renderWithProviders(<WeatherView place={kyivPlace} />);

    expect(screen.getByText('Loading forecast…')).toBeInTheDocument();

    const now = await screen.findByRole('region', { name: 'Kyiv' });
    expect(now).toHaveTextContent('Ukraine, local time 21:');
    // "Kyiv City" would only repeat the name.
    expect(now).not.toHaveTextContent('Kyiv City');
    expect(screen.getByTestId('current-temp')).toHaveTextContent('-2°');
    expect(within(now).getByText('Overcast')).toBeInTheDocument();
    expect(within(now).getByText('Feels like -5°')).toBeInTheDocument();
    // The fixture's chance of rain stays above 50% from 12:00 to midnight.
    expect(within(now).getByText(/^Rain soon$/)).toBeInTheDocument();
    expect(within(now).getByText('Wear a warm coat')).toBeInTheDocument();
    expect(within(now).getByText('Take an umbrella')).toBeInTheDocument();
    expect(container.querySelector('[data-sky]')).toHaveAttribute('data-sky', 'cloudy night');
  });

  it('lists days and opens one in place', async () => {
    mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(14)) });
    renderWithProviders(<WeatherView place={kyivPlace} />);

    const days = await screen.findAllByTestId('daily-item');
    expect(days).toHaveLength(7);
    expect(days[0]).toHaveTextContent('Today');
    expect(days[2]).toHaveTextContent('Thu, 17');
    expect(days[2]).toHaveTextContent('Overcast');
    expect(days[2]).toHaveTextContent('High 0 degrees Celsius, low minus 4 degrees Celsius');

    const row = within(days[2] as HTMLElement).getByRole('button');
    expect(row).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'true');
    expect(days[2]).toHaveTextContent('Rain in the afternoon and in the evening');
    expect(within(days[2] as HTMLElement).getAllByRole('listitem')).toHaveLength(8);
    expect(within(days[2] as HTMLElement).getByText('up to 6.1 m/s')).toBeInTheDocument();
    expect(within(days[2] as HTMLElement).getByText('-8° to -3°')).toBeInTheDocument();
    await userEvent.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(screen.getByRole('button', { name: 'Show 14 days' }));
    expect(screen.getAllByTestId('daily-item')).toHaveLength(14);
    expect(screen.getByRole('heading', { name: '14 days' })).toBeInTheDocument();
  });

  it('opens a day in a sheet on phones', async () => {
    stubPhone();
    mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
    renderWithProviders(<WeatherView place={kyivPlace} />);

    const [, second] = await screen.findAllByTestId('daily-item');
    await userEvent.click(within(second as HTMLElement).getByRole('button'));

    const sheet = screen.getByRole('dialog', { name: 'Wednesday, December 16' });
    expect(sheet).toHaveTextContent('Overcast, -4° at night');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says when to go out once the air quality is known, or without it', async () => {
    let answer: (response: Response) => void = () => {};
    mockFetch({
      'v1/forecast': () => jsonResponse(makeForecastResponse(3)),
      'air-quality': () => new Promise<Response>(resolve => (answer = resolve))
    });
    renderWithProviders(<WeatherView place={kyivPlace} />);
    await screen.findByText('Loading air quality…');
    expect(screen.queryByText(/Best time to go out/)).not.toBeInTheDocument();
    answer(new Response('nope', { status: 503 }));
    // It's 21:10, so it's about tomorrow.
    expect(await screen.findByText(/^Best time tomorrow: /)).toBeInTheDocument();
  });

  it('shows an important event close to the place, and only then', async () => {
    mockFetch({
      'v1/forecast': () => jsonResponse(makeForecastResponse(3)),
      '/api/news': () => jsonResponse(makeNewsResponse())
    });
    const { unmount } = renderWithProviders(
      <WeatherView place={{ ...kyivPlace, latitude: 36.06, longitude: 103.79 }} />
    );
    const card = await screen.findByRole('region', { name: 'Near here' });
    expect(card).toHaveTextContent('Earthquake, magnitude 6.5');
    expect(card).toHaveTextContent('140 km away');
    expect(card).not.toHaveTextContent('Eruption');
    expect(within(card).getByRole('link', { name: 'All nearby events' })).toHaveAttribute(
      'href',
      '/news?near=703448'
    );
    unmount();

    const { queryClient } = renderWithProviders(<WeatherView place={kyivPlace} />);
    await waitFor(() => expect(queryClient.getQueryData(['news'])).toBeDefined());
    await screen.findByRole('heading', { name: '24 hours' });
    expect(screen.queryByRole('region', { name: 'Near here' })).not.toBeInTheDocument();
  });

  it('shows daylight, sunrise and sunset', async () => {
    mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(1)) });
    renderWithProviders(<WeatherView place={kyivPlace} />);
    const sun = await screen.findByRole('region', { name: 'Sun' });
    expect(sun).toHaveTextContent('8 h 3 min');
    expect(sun).toHaveTextContent('07:51');
    expect(sun).toHaveTextContent('15:54');
  });

  it('shows an error with a working retry button', async () => {
    let calls = 0;
    mockFetch({
      'v1/forecast': () => {
        calls += 1;
        return calls === 1 ? jsonResponse({}, 503) : jsonResponse(makeForecastResponse(1));
      }
    });
    renderWithProviders(<WeatherView place={kyivPlace} />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/could not load the forecast/i);
    expect(alert).toHaveTextContent(/temporarily unavailable/i);
    expect(alert).not.toHaveTextContent(/503/);
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));

    expect(await screen.findByRole('heading', { name: 'Kyiv' })).toBeInTheDocument();
  });

  it('shows a dash for values the API did not provide', async () => {
    const raw = makeForecastResponse(1);
    raw.current.temperature_2m = null;
    raw.current.wind_speed_10m = null;
    raw.current.wind_direction_10m = null;
    mockFetch({ 'v1/forecast': () => jsonResponse(raw) });
    renderWithProviders(<WeatherView place={kyivPlace} />);

    expect(await screen.findByTestId('current-temp')).toHaveTextContent('—');
    expect(stat('Wind')).toHaveTextContent('—gusts 4');
    expect(screen.queryByText('Advice')).toBeInTheDocument();
  });

  describe('freshness', () => {
    afterEach(() => {
      vi.useRealTimers();
      focusManager.setFocused(undefined);
    });

    it('shows a live local clock for the place and when the data was checked', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date('2026-12-15T19:03:00Z') });
      mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
      renderWithProviders(<WeatherView place={kyivPlace} />);

      expect(await screen.findByTestId('local-time')).toHaveTextContent('21:03');
      expect(screen.getByText(/conditions as of .* · updated just now/i)).toBeInTheDocument();

      await act(() => vi.advanceTimersByTimeAsync(2 * 60_000));

      expect(screen.getByTestId('local-time')).toHaveTextContent('21:05');
      expect(screen.getByText(/updated 2 min ago/i)).toBeInTheDocument();
    });

    it('moves "Today" and the hourly strip on when the data is from yesterday', async () => {
      // Fetched 2026-12-15 21:00 in Kyiv (fixtures); reopened at 08:05 the next morning.
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-16T06:05:00Z') });
      mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
      renderWithProviders(<WeatherView place={kyivPlace} />);

      const items = await screen.findAllByTestId('daily-item');
      expect(items).toHaveLength(2);
      expect(items[0]).toHaveTextContent('Today');
      expect(items[1]).toHaveTextContent('Thu, 17');

      const hourly = screen.getByRole('region', { name: /24 hours, scroll/i });
      const times = within(hourly)
        .getAllByRole('listitem')
        .map(item => item.lastElementChild?.textContent);
      expect(times.slice(0, 3)).toEqual(['Now', '10:00', '12:00']);
      expect(times).toHaveLength(12);
    });

    it('takes the weather now from the forecast when the measured one is old', async () => {
      // Measured at 21:00: 20° and rain. Reopened at 09:10 the next morning: 5° and clear.
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-16T07:10:00Z') });
      const response = makeForecastResponse(3);
      const { current, hourly } = response;
      Object.assign(current, { temperature_2m: 20, apparent_temperature: 20, weather_code: 61 });
      hourly.temperature_2m = hourly.time.map(() => 5);
      hourly.apparent_temperature = hourly.time.map(() => 3);
      hourly.weather_code = hourly.time.map(() => 0);
      hourly.precipitation_probability = hourly.time.map(() => 0);
      mockFetch({ 'v1/forecast': () => jsonResponse(response) });
      const { container } = renderWithProviders(<WeatherView place={kyivPlace} />);

      expect(await screen.findByTestId('current-temp')).toHaveTextContent('5°');
      const now = screen.getByRole('region', { name: 'Kyiv' });
      expect(now).toHaveTextContent('Feels like 3°');
      expect(now).not.toHaveTextContent(/rain until|umbrella/i);
      expect(container.querySelector('[data-sky]')?.getAttribute('data-sky')).toMatch(/^clear/);
      const hours = screen.getByRole('region', { name: /24 hours, scroll/i });
      expect(within(hours).getAllByRole('listitem')[0]).toHaveTextContent('5°');
      // Nobody has measured these since.
      expect(stat('Humidity')).toHaveTextContent('—');
      expect(stat('Visibility')).toHaveTextContent('—');
      expect(screen.getByText(/^Forecast for 09:00 · /)).toBeInTheDocument();
    });

    it('does not promise a dry day over a lower chance of rain', async () => {
      const response = makeForecastResponse(3);
      const { hourly } = response;
      hourly.precipitation_probability = hourly.time.map(() => 30);
      mockFetch({ 'v1/forecast': () => jsonResponse(response) });
      renderWithProviders(<WeatherView place={kyivPlace} />);
      expect(await screen.findByText('Precipitation possible')).toBeVisible();
      expect(screen.queryByText('No precipitation')).not.toBeInTheDocument();
    });

    it('refreshes on demand', async () => {
      const fetchMock = mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
      renderWithProviders(<WeatherView place={kyivPlace} />);
      await screen.findByRole('heading', { name: 'Kyiv' });

      await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));

      await vi.waitFor(() => expect(callsTo(fetchMock, 'v1/forecast')).toHaveLength(2));
    });

    it('refetches periodically while the tab is open', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const fetchMock = mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
      renderWithProviders(<WeatherView place={kyivPlace} />);
      await screen.findByRole('heading', { name: 'Kyiv' });

      await act(() => vi.advanceTimersByTimeAsync(FORECAST_REFRESH_MS + 1_000));

      expect(callsTo(fetchMock, 'v1/forecast')).toHaveLength(2);
    });

    it('refetches stale data when the window regains focus', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const fetchMock = mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
      renderWithProviders(<WeatherView place={kyivPlace} />);
      await screen.findByRole('heading', { name: 'Kyiv' });

      act(() => focusManager.setFocused(false));
      await act(() => vi.advanceTimersByTimeAsync(6 * 60_000));
      act(() => focusManager.setFocused(true));

      await vi.waitFor(() => expect(callsTo(fetchMock, 'v1/forecast')).toHaveLength(2));
    });

    it('keeps the last forecast on screen when a background refresh fails', async () => {
      let fail = false;
      mockFetch({
        'v1/forecast': () => (fail ? jsonResponse({}, 503) : jsonResponse(makeForecastResponse(3)))
      });
      renderWithProviders(<WeatherView place={kyivPlace} />);
      await screen.findByRole('heading', { name: 'Kyiv' });

      fail = true;
      await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));

      expect(await screen.findByText(/couldn't update, last checked/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Kyiv' })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('when the service never answers', () => {
    beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
    const waitForLimit = () => act(() => vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 1_000));

    it('ends the first load with an error and a way to try again', async () => {
      stubHangingFetch();
      renderWithProviders(<WeatherView place={kyivPlace} />);
      await waitForLimit();
      expect(await screen.findByRole('alert')).toHaveTextContent(/check your internet connection/i);
      expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
    });

    it('ends a refresh, and the button works again', async () => {
      mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
      renderWithProviders(<WeatherView place={kyivPlace} />);
      await screen.findByRole('heading', { name: 'Kyiv' });

      stubHangingFetch();
      const refresh = screen.getByRole('button', { name: 'Refresh' });
      act(() => refresh.click());
      await vi.waitFor(() => expect(refresh).toHaveAttribute('aria-disabled', 'true'));
      await waitForLimit();
      expect(await screen.findByText(/couldn't update/i)).toBeInTheDocument();
      expect(refresh).not.toHaveAttribute('aria-disabled');
    });
  });

  describe('offline', () => {
    it('waits for the connection instead of spinning forever', async () => {
      const fetchMock = mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
      act(() => onlineManager.setOnline(false));
      renderWithProviders(<WeatherView place={kyivPlace} />);

      expect(await screen.findByRole('alert')).toHaveTextContent(/you're offline/i);
      expect(fetchMock).not.toHaveBeenCalled();

      act(() => onlineManager.setOnline(true));

      expect(await screen.findByRole('heading', { name: 'Kyiv' })).toBeInTheDocument();
    });

    it('keeps the loaded forecast and says it is offline', async () => {
      mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
      renderWithProviders(<WeatherView place={kyivPlace} />);
      await screen.findByRole('heading', { name: 'Kyiv' });

      act(() => onlineManager.setOnline(false));

      expect(screen.getByText(/offline, last checked just now/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Kyiv' })).toBeInTheDocument();
    });
  });
});

describe('details', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the measurements with their notes', async () => {
    mockFetch({ 'v1/forecast': () => jsonResponse(makeForecastResponse(3)) });
    renderWithProviders(<WeatherView place={kyivPlace} />);
    await screen.findByRole('heading', { name: 'Kyiv' });

    expect(stat('Wind')).toHaveTextContent('1.8 m/sWNW, gusts 4');
    expect(stat('Humidity')).toHaveTextContent('94%dew point -3°');
    expect(stat('Pressure')).toHaveTextContent('1019 hPafalling');
    expect(stat('Visibility')).toHaveTextContent('12.4 km');
    expect(stat('Cloud cover')).toHaveTextContent('96%');
    expect(stat('UV index')).toHaveTextContent('0low');
  });
});
