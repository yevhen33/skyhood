import axe from 'axe-core';
import { screen, within } from '@testing-library/react';
import { LISTED_CITIES, listedCityName } from '../../config/cities';
import { FOOTER_CITIES } from '../../config/footerCities';
import { LANGUAGES } from '../../i18n/languages';
import { en } from '../../i18n/messages/en';
import { ru } from '../../i18n/messages/ru';
import { uk } from '../../i18n/messages/uk';
import { SESSION_STORAGE_KEY } from '../../lib/accounts';
import { renderWithProviders } from '../../test/utils';
import Footer from './Footer';

const MESSAGES = { en, uk, ru };

beforeEach(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
});
afterEach(() => {
  vi.unstubAllEnvs();
  localStorage.clear();
});

describe('Footer', () => {
  it.each(LANGUAGES)('names every city as the rest of the site (%s)', language => {
    const names = FOOTER_CITIES.map(id => {
      const city = LISTED_CITIES.find(([listed]) => listed === id);
      return city && listedCityName(city, language);
    });
    expect(MESSAGES[language].layout.footer.cities).toEqual(names);
  });

  it('leads to the pages, the cities and the forum', async () => {
    const { container } = renderWithProviders(<Footer />);
    expect(screen.getByRole('link', { name: 'Kyiv' })).toHaveAttribute('href', '/search/703448');
    const forum = within(screen.getByRole('navigation', { name: 'Forum' }));
    expect(forum.getByRole('link', { name: 'Travel' })).toHaveAttribute(
      'href',
      '/forum?topic=travel'
    );
    const { violations } = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } }
    });
    expect(violations).toEqual([]);
  });

  it('is short on the account pages', () => {
    renderWithProviders(<Footer isShort />);
    expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([
      '/about',
      '/privacy',
      '/terms',
      'https://open-meteo.com/',
      'https://www.geonames.org/'
    ]);
  });

  it('does not lead to a hidden forum', () => {
    vi.stubEnv('VITE_FORUM_HIDDEN', 'true');
    renderWithProviders(<Footer />);
    expect(screen.queryByRole('link', { name: 'Forum' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Forum' })).not.toBeInTheDocument();
  });

  it('offers an account only to people without one, and only where there are accounts', () => {
    const { unmount } = renderWithProviders(<Footer />);
    expect(screen.getByRole('link', { name: 'Create an account' })).toBeVisible();
    unmount();
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    const signedIn = renderWithProviders(<Footer />);
    expect(screen.getByRole('link', { name: 'Set up the warnings' })).toHaveAttribute(
      'href',
      '/account/settings'
    );
    signedIn.unmount();
    vi.stubEnv('VITE_SUPABASE_URL', '');
    renderWithProviders(<Footer />);
    expect(screen.queryByText('Know about bad weather in advance')).not.toBeInTheDocument();
  });
});
