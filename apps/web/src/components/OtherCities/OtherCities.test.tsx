import { screen } from '@testing-library/react';
import { LISTED_CITIES } from '../../config/cities';
import { kyivPlace } from '../../test/fixtures';
import { renderWithProviders } from '../../test/utils';
import AllCities from './AllCities';
import OtherCities from './OtherCities';

const hrefs = () =>
  screen.getAllByRole('link', { hidden: true }).map(link => link.getAttribute('href'));

describe('links to other cities', () => {
  it('leads from a city to the ones around it', () => {
    renderWithProviders(<OtherCities place={kyivPlace} />);
    expect(screen.getByRole('heading', { name: 'Weather in nearby cities' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Irpin' })).toBeInTheDocument();
    expect(hrefs()).not.toContain('/search/703448');
    expect(screen.getByRole('link', { name: 'All cities' })).toHaveAttribute('href', '/search');
  });

  it('shows popular cities for the current location and far from everything', () => {
    const { unmount } = renderWithProviders(
      <OtherCities place={{ ...kyivPlace, id: undefined }} />
    );
    expect(screen.getByRole('heading', { name: 'Weather in popular cities' })).toBeInTheDocument();
    unmount();

    renderWithProviders(
      <OtherCities place={{ ...kyivPlace, id: 1, latitude: -50, longitude: -130 }} />
    );
    expect(screen.getByRole('heading', { name: 'Weather in popular cities' })).toBeInTheDocument();
  });

  it('has a link to every listed city', () => {
    renderWithProviders(<AllCities />);
    expect(new Set(hrefs())).toEqual(new Set(LISTED_CITIES.map(([id]) => `/search/${id}`)));
  });
});
