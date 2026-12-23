import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../../api/account';
import { SESSION_STORAGE_KEY } from '../../lib/accounts';
import { renderWithProviders, stubPhone } from '../../test/utils';
import { Header } from '../Layout/Header';

vi.mock('../../api/account', async importOriginal => ({
  ...(await importOriginal<typeof api>()),
  loadAccount: vi.fn(),
  onSignedOut: vi.fn(() => () => {})
}));

const account: api.SignedIn = {
  signedIn: true,
  id: 'user-1',
  email: 'ann@example.com',
  profile: { username: 'ann', display_name: 'Ann', avatar: null, visibility: 'everyone' },
  access: { status: 'active', suspended_until: null }
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
});
afterEach(() => {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('the way to the account', () => {
  it('is a button in the header on desktop, which loads nothing for guests', () => {
    renderWithProviders(<Header />);
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/account');
    expect(api.loadAccount).not.toHaveBeenCalled();
  });

  it('shows who is signed in', async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    vi.mocked(api.loadAccount).mockResolvedValue(account);
    renderWithProviders(<Header />);
    const link = await screen.findByRole('link', { name: 'Account: Ann' });
    expect(link).toHaveAttribute('href', '/account');
  });

  it('stays a sign-in button when the profile cannot be loaded', async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    vi.mocked(api.loadAccount).mockRejectedValue(new api.AccountError(0, 'failed', 'offline'));
    renderWithProviders(<Header />);
    await waitFor(() => expect(api.loadAccount).toHaveBeenCalled());
    expect(screen.getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('is the first row of the settings on phones, and closes them', async () => {
    stubPhone();
    renderWithProviders(<Header />);
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }));

    const row = await screen.findByRole('link', { name: /Sign in.*Friends and online status/ });
    expect(row).toHaveAttribute('href', '/account');
    await userEvent.click(row);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('does not exist in builds without accounts', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    renderWithProviders(<Header />);
    expect(screen.queryByRole('link', { name: 'Sign in' })).not.toBeInTheDocument();
  });
});
