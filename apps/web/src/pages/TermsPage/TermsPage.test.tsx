import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppRoutes } from '../../app/AppRoutes';
import { useLanguageStore } from '../../store/languageStore';
import { renderWithProviders } from '../../test/utils';

afterEach(() => {
  vi.unstubAllEnvs();
  act(() => useLanguageStore.getState().setLanguage('en'));
});

const open = () => renderWithProviders(<AppRoutes />, { route: '/about' });

describe('TermsPage', () => {
  it('opens from the footer and says forecasts are not warnings', async () => {
    open();
    await screen.findByRole('heading', { level: 1, name: 'About the app' });
    await userEvent.click(screen.getByRole('link', { name: 'Terms' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Terms of use' })).toBeVisible();
    expect(screen.getByText(/not an official warning service/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'feedback form' })).toHaveAttribute(
      'href',
      '/about#feedback'
    );
    // Without accounts there are no rules about them.
    expect(screen.queryByText(/at least 16 years old/)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Moderation' })).not.toBeInTheDocument();
  });

  it('sets the minimum age and the rules when accounts are on', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_test');
    act(() => useLanguageStore.getState().setLanguage('uk'));
    renderWithProviders(<AppRoutes />, { route: '/terms' });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Умови використання' })
    ).toBeVisible();
    expect(screen.getByText(/щонайменше 16 років/)).toBeVisible();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(6);
    expect(screen.getByRole('heading', { name: 'Модерація' })).toBeVisible();
  });
});
