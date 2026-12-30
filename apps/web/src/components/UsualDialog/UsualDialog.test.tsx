import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { Place } from '../../api/types';
import { lazyModules } from '../../app/routeModules';
import { useUnitsStore } from '../../store/unitsStore';
import { kyivPlace, makeArchiveResponse, makeForecastResponse } from '../../test/fixtures';
import {
  createTestQueryClient,
  jsonResponse,
  mockFetch,
  renderWithProviders
} from '../../test/utils';
import { WeatherView } from '../WeatherView/WeatherView';
import type * as DrawPicture from './drawPicture';
import { drawPicture, toFile } from './drawPicture';

vi.mock('./drawPicture', async importOriginal => ({
  ...(await importOriginal<typeof DrawPicture>()),
  drawPicture: vi.fn(),
  toFile: vi.fn()
}));

const picture = new File(['picture'], 'skyhood.jpg', { type: 'image/jpeg' });

beforeEach(() => {
  vi.mocked(drawPicture).mockResolvedValue();
  vi.mocked(toFile).mockResolvedValue(picture);
  // jsdom has neither.
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:picture', revokeObjectURL: () => {} })
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  useUnitsStore.setState(useUnitsStore.getInitialState());
});

/** The fixture's high is 0.4 °C. */
function renderWeather(usual: () => Response, place: Place = kyivPlace) {
  mockFetch({
    'v1/forecast': () => jsonResponse(makeForecastResponse(3)),
    'v1/archive': usual
  });
  return renderWithProviders(<WeatherView place={place} />);
}

async function openDialog() {
  await userEvent.click(await screen.findByRole('button', { name: /than usual$/ }));
  return within(await screen.findByRole('dialog', { name: /than usual$/ }));
}

function stubShare(share: () => Promise<void>) {
  const shareMock = vi.fn(share);
  vi.stubGlobal('navigator', {
    language: 'en',
    onLine: true,
    canShare: () => true,
    share: shareMock
  });
  return shareMock;
}

describe('a day that is not usual', () => {
  it('says how much warmer it is and shows the usual range', async () => {
    renderWeather(() => jsonResponse(makeArchiveResponse(-5)));
    const dialog = await openDialog();
    expect(dialog.getByRole('heading', { name: '5° warmer than usual' })).toBeInTheDocument();
    expect(await dialog.findByText('from -5° to -5°')).toBeInTheDocument();
    expect(dialog.getByText(/1991–2020/)).toBeInTheDocument();
    expect(drawPicture).toHaveBeenCalledWith(
      expect.any(HTMLCanvasElement),
      '/sky/clouds-night-wide.webp',
      {
        heading: 'Kyiv, December 15',
        difference: '5° warmer than usual',
        caption: 'Up to 0° today, usually about -5°'
      }
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('says when it is colder', async () => {
    renderWeather(() => jsonResponse(makeArchiveResponse(8)));
    expect(await screen.findByRole('button', { name: '8° colder than usual' })).toBeVisible();
  });

  it.each([
    ['close to usual', () => jsonResponse(makeArchiveResponse(1))],
    ['without the archive', () => jsonResponse({ error: true, reason: 'limit' }, 429)]
  ])('shows only the weather %s', async (_, usual) => {
    const { queryClient } = renderWeather(usual);
    await screen.findByTestId('current-temp');
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('button', { name: /than usual/ })).not.toBeInTheDocument();
  });

  it('never names the place where the person is', async () => {
    renderWeather(() => jsonResponse(makeArchiveResponse(-5)), {
      ...kyivPlace,
      id: undefined,
      name: 'Small Village'
    });
    const dialog = await openDialog();
    await dialog.findByText(/1991–2020/);
    // Drawn in an effect, after the text is there.
    await waitFor(() =>
      expect(drawPicture).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ heading: 'December 15' })
      )
    );
    expect(dialog.queryByText(/Small Village/)).not.toBeInTheDocument();
  });
});

describe('the window', () => {
  it('stays closed after a change of the place, also back at the first one', async () => {
    mockFetch({
      'v1/forecast': () => jsonResponse(makeForecastResponse(3)),
      'v1/archive': () => jsonResponse(makeArchiveResponse(-5))
    });
    const client = createTestQueryClient();
    const view = (place: Place) => (
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <WeatherView place={place} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const { rerender } = render(view(kyivPlace));
    await openDialog();
    rerender(view({ ...kyivPlace, id: 1, name: 'Lviv', latitude: 49.84 }));
    await screen.findByRole('region', { name: 'Lviv' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    rerender(view(kyivPlace));
    await screen.findByRole('region', { name: 'Kyiv' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('can load its content again after a failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(lazyModules, 'usualDetails').mockRejectedValueOnce(new TypeError('Failed to fetch'));
    renderWeather(() => jsonResponse(makeArchiveResponse(-5)));
    const dialog = await openDialog();
    await userEvent.click(await dialog.findByRole('button', { name: /try again/i }));
    expect(await dialog.findByText(/1991–2020/)).toBeInTheDocument();
  });
});

describe('the picture', () => {
  it('is shared as a file', async () => {
    const share = stubShare(() => Promise.resolve());
    renderWeather(() => jsonResponse(makeArchiveResponse(-5)));
    const dialog = await openDialog();
    const button = await dialog.findByRole('button', { name: 'Share the picture' });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(share).toHaveBeenCalledWith({ files: [picture] });
  });

  it('is saved where files cannot be shared', async () => {
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderWeather(() => jsonResponse(makeArchiveResponse(-5)));
    const dialog = await openDialog();
    await userEvent.click(await dialog.findByRole('button', { name: 'Save the picture' }));
    expect(save).toHaveBeenCalledOnce();
  });

  it.each([
    ['nothing more after the person closed the sheet', 'AbortError', 0],
    ['a saved file when sharing failed', 'NotAllowedError', 1]
  ])('leaves %s', async (_, reason, saved) => {
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const share = stubShare(() => Promise.reject(new DOMException('no', reason)));
    renderWeather(() => jsonResponse(makeArchiveResponse(-5)));
    const dialog = await openDialog();
    const button = await dialog.findByRole('button', { name: 'Share the picture' });
    await waitFor(() => expect(button).toBeEnabled());
    await userEvent.click(button);
    expect(share).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledTimes(saved);
  });

  it('says when it could not be drawn', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(drawPicture).mockRejectedValue(new Error('No canvas'));
    renderWeather(() => jsonResponse(makeArchiveResponse(-5)));
    const dialog = await openDialog();
    expect(await dialog.findByText(/could not make the picture/i)).toBeVisible();
    expect(await dialog.findByRole('button', { name: 'Share the picture' })).toBeDisabled();
  });
});
