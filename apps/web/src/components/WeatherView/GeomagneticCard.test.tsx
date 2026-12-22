import { screen, within } from '@testing-library/react';
import { GeomagneticCard } from './GeomagneticCard';
import type { KpPeriod } from '../../lib/spaceWeatherSchema';
import { jsonResponse, mockFetch, renderWithProviders } from '../../test/utils';

afterEach(() => vi.unstubAllGlobals());

const NOW = new Date('2026-12-21T19:00:00Z');
const card = () => screen.getByRole('region', { name: 'Magnetic storms' });

const period = (time: string, kp: number): KpPeriod => ({ time, kp, kind: 'predicted' });

function renderCard(kp: KpPeriod[]) {
  mockFetch({ 'space-weather': () => jsonResponse({ updatedAt: NOW.toISOString(), kp }) });
  renderWithProviders(<GeomagneticCard now={NOW} timeZone="UTC" today="2026-12-21" />);
}

describe('GeomagneticCard', () => {
  it('shows the current level and the highest Kp of each day', async () => {
    renderCard([
      period('2026-12-21T18:00:00Z', 2.33),
      period('2026-12-21T21:00:00Z', 3.67),
      period('2026-12-22T03:00:00Z', 5.33),
      period('2026-12-23T00:00:00Z', 7)
    ]);

    expect(await screen.findByText('Calm')).toBeInTheDocument();
    expect(within(card()).getByText('No magnetic storm')).toBeInTheDocument();
    expect(within(card()).getByText('Kp index, NOAA')).toBeInTheDocument();

    const days = within(card()).getAllByRole('definition');
    expect(days.map(day => day.textContent)).toEqual(['Kp 4', 'Kp 5 G1', 'Kp 7 G3']);
    expect(within(card()).getByText('Today')).toBeInTheDocument();
  });

  it('names a storm by the NOAA scale, without health advice', async () => {
    renderCard([period('2026-12-21T18:00:00Z', 6.67)]);

    expect(await screen.findByText('G3 storm')).toBeInTheDocument();
    expect(
      within(card()).getByText('Strong storm, auroras possible at mid latitudes too')
    ).toBeInTheDocument();
  });

  it('fails quietly when the data is unavailable', async () => {
    mockFetch({ 'space-weather': () => new Response('nope', { status: 502 }) });
    renderWithProviders(<GeomagneticCard now={NOW} timeZone="UTC" today="2026-12-21" />);
    expect(
      await screen.findByText('Geomagnetic data is unavailable right now.')
    ).toBeInTheDocument();
  });
});
