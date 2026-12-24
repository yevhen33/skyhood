import { act, configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toForecast } from '../../api/openMeteo';
import { reportError } from '../../lib/monitoring';
import {
  FIXTURE_NOW,
  kyivPlace,
  makeForecastResponse,
  makeRainMapResponse
} from '../../test/fixtures';
import { jsonResponse, mockFetch, renderWithProviders } from '../../test/utils';
import { createRainMap, type RainMapHandle, type RainMapOptions } from './createRainMap';
import { RainMapCard } from './RainMapCard';

// WebGL needs a real browser.
vi.mock('./createRainMap', () => ({ createRainMap: vi.fn() }));
vi.mock('../../lib/monitoring', () => ({ reportError: vi.fn() }));

interface FakeMap extends RainMapHandle {
  options: RainMapOptions;
}
let maps: FakeMap[] = [];
let scrollIntoView: () => void;

const rain = makeRainMapResponse();
const forecast = toForecast(makeForecastResponse(7));

beforeEach(() => {
  maps = [];
  vi.mocked(createRainMap).mockImplementation(options => {
    const map = {
      options,
      show: vi.fn((index: number) => options.onShown(index)),
      retry: vi.fn(),
      remove: vi.fn()
    };
    maps.push(map);
    return map;
  });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        scrollIntoView = () =>
          act(() =>
            callback(
              [{ isIntersecting: true } as IntersectionObserverEntry],
              this as unknown as IntersectionObserver
            )
          );
      }
      observe() {}
      disconnect() {}
    }
  );
});
afterEach(() => {
  configure({ reactStrictMode: false });
  vi.unstubAllGlobals();
});

function renderCard(now = FIXTURE_NOW) {
  return renderWithProviders(
    <RainMapCard
      place={kyivPlace}
      hourly={forecast.hourly.map(hour => ({ ...hour, precipitation: 0 }))}
      now={now}
      timeZone="Europe/Kyiv"
      today={forecast.current.time.slice(0, 10)}
    />
  );
}

async function openMap() {
  renderCard();
  scrollIntoView();
  await userEvent.click(await screen.findByRole('button', { name: /Open the precipitation map/ }));
  return screen.findByRole('dialog', { name: 'Precipitation map: Kyiv' });
}

it('loads nothing until someone scrolls to it', async () => {
  const fetchMock = mockFetch({ '/api/rain-map': () => jsonResponse(rain) });
  renderCard();
  expect(screen.getByRole('heading', { name: 'Precipitation map' })).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();

  scrollIntoView();
  expect(await screen.findByRole('button', { name: /Shown: Now/ })).toBeInTheDocument();
  expect(maps[0]?.options).toMatchObject({ run: rain.run, isInteractive: false });
  expect(screen.getByRole('link', { name: /OpenStreetMap/ })).toBeInTheDocument();
});

it('opens on the whole screen, where the slider changes the hour', async () => {
  mockFetch({ '/api/rain-map': () => jsonResponse(rain) });
  const dialog = await openMap();
  const map = maps.at(-1);
  expect(map?.options.isInteractive).toBe(true);

  const slider = within(dialog).getByRole('slider', { name: 'Hour' });
  expect(slider).toHaveAttribute('aria-valuetext', 'Now');
  expect(slider).toHaveAttribute('max', '24');

  fireEvent.change(slider, { target: { value: '3' } });
  expect(map?.show).toHaveBeenLastCalledWith(3);

  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(map?.remove).toHaveBeenCalled();
});

it('plays hour by hour, but not past an hour that is still loading', async () => {
  mockFetch({ '/api/rain-map': () => jsonResponse(rain) });
  const dialog = await openMap();
  const map = maps.at(-1);
  const slider = within(dialog).getByRole('slider');
  // Set before the player starts: later it could already be past that hour.
  vi.mocked(map?.show ?? vi.fn()).mockImplementation(index => {
    if (index < 2) map?.options.onShown(index);
  });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Play' }));
  await waitFor(() => expect(slider).toHaveValue('2'));
  expect(within(dialog).getByText('Loading…')).toBeInTheDocument();
  await new Promise(resolve => setTimeout(resolve, 900));
  expect(slider).toHaveValue('2');

  act(() => map?.options.onShown(2));
  await waitFor(() => expect(slider).toHaveValue('3'));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Pause' }));
  expect(within(dialog).getByRole('button', { name: 'Play' })).toBeInTheDocument();
});

it('says when the rain of an hour did not load, and tries again', async () => {
  mockFetch({ '/api/rain-map': () => jsonResponse(rain) });
  const dialog = await openMap();
  const map = maps.at(-1);
  act(() => map?.options.onError());
  expect(within(dialog).getByRole('alert')).toHaveTextContent('did not load');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Try again' }));
  expect(map?.retry).toHaveBeenCalledOnce();
  act(() => map?.options.onShown(0));
  expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
});

it('never shows a dry map on the card when its rain did not load', async () => {
  mockFetch({ '/api/rain-map': () => jsonResponse(rain) });
  renderCard();
  scrollIntoView();
  await screen.findByRole('button', { name: /Shown: Now/ });
  act(() => maps[0]?.options.onError());
  expect(screen.getByRole('alert')).toHaveTextContent('not available');
  expect(maps[0]?.remove).toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('button', { name: /Shown: Now/ })).toBeInTheDocument();
  expect(maps).toHaveLength(2);
});

it('leaves out hours that are over', async () => {
  mockFetch({ '/api/rain-map': () => jsonResponse(rain) });
  renderCard(new Date(FIXTURE_NOW.getTime() + 2 * 60 * 60 * 1000));
  scrollIntoView();
  await screen.findByRole('button', { name: /Shown: Now/ });
  expect(maps[0]?.options.hours).toEqual(rain.hours.slice(2));
});

it('opens in StrictMode, where effects run twice', async () => {
  mockFetch({ '/api/rain-map': () => jsonResponse(rain) });
  configure({ reactStrictMode: true });
  const dialog = await openMap();
  await new Promise(resolve => setTimeout(resolve, 50));
  expect(dialog).toBeInTheDocument();
});

it('offers another try when the list of hours fails', async () => {
  let isDown = true;
  mockFetch({
    '/api/rain-map': () =>
      isDown ? jsonResponse({ error: 'unavailable' }, 502) : jsonResponse(rain)
  });
  renderCard();
  scrollIntoView();
  expect(await screen.findByRole('alert')).toHaveTextContent('not available');
  isDown = false;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('button', { name: /Shown: Now/ })).toBeInTheDocument();
});

it('leaves the forecast alone in a browser without WebGL', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(createRainMap).mockImplementation(() => {
    throw new Error('Failed to initialize WebGL');
  });
  mockFetch({ '/api/rain-map': () => jsonResponse(rain) });
  renderCard();
  scrollIntoView();
  expect(await screen.findByRole('alert')).toHaveTextContent('not available');
  expect(reportError).toHaveBeenCalled();
});
