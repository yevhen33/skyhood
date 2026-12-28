import { screen } from '@testing-library/react';
import { LISTED_CITIES } from '../../config/cities';
import { kyivPlace } from '../../test/fixtures';
import { renderWithProviders } from '../../test/utils';
import AllCities from './AllCities';
import OtherCities from './OtherCities';

const CITY_PAGE = { route: '/search/703448', path: '/search/:id' };

const hrefs = () =>
  screen.getAllByRole('link', { hidden: true }).map(link => link.getAttribute('href'));

describe('links to other cities', () => {
  it('leads from a city to the ones around it', () => {
    renderWithProviders(<OtherCities place={kyivPlace} />, CITY_PAGE);
    expect(screen.getByRole('heading', { name: 'Weather in nearby cities' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Irpin' })).toBeInTheDocument();
    expect(hrefs()).not.toContain('/search/703448');
    expect(screen.getByRole('link', { name: 'All cities' })).toHaveAttribute(
      'href',
      '/search#all-cities'
    );
  });

  it('shows popular cities on the home page and far from everything', () => {
    const { unmount } = renderWithProviders(<OtherCities place={kyivPlace} />);
    expect(screen.getByRole('heading', { name: 'Weather in popular cities' })).toBeInTheDocument();
    unmount();

    renderWithProviders(
      <OtherCities place={{ ...kyivPlace, id: 1, latitude: -50, longitude: -130 }} />,
      CITY_PAGE
    );
    expect(screen.getByRole('heading', { name: 'Weather in popular cities' })).toBeInTheDocument();
  });

  it('opens the list when it was asked for', () => {
    const scroll = vi.fn();
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(scroll);
    renderWithProviders(<AllCities />, { route: '/search#all-cities' });
    expect(screen.getByRole('link', { name: 'Irpin' })).toBeVisible();
    expect(scroll).toHaveBeenCalled();
  });

  it('has a link to every listed city', () => {
    renderWithProviders(<AllCities />);
    expect(new Set(hrefs())).toEqual(new Set(LISTED_CITIES.map(([id]) => `/search/${id}`)));
  });
});
