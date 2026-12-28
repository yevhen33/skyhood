import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lazyModules } from '../../app/routeModules';
import { renderWithProviders } from '../../test/utils';
import SearchPage from './SearchPage';

it('loads the list of cities again after a failure, for those who asked for it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
  vi.spyOn(lazyModules, 'allCities').mockRejectedValueOnce(new Error('chunk 404'));
  renderWithProviders(<SearchPage />, { route: '/search#all-cities' });

  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('link', { name: 'Irpin' })).toBeVisible();
});
