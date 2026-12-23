import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../../api/account';
import { SESSION_STORAGE_KEY } from '../../lib/accounts';
import { renderWithProviders, stubPhone } from '../../test/utils';
import { Header } from '../Layout/Header';

vi.mock('../../api/account', async importOriginal => ({
  ...(await importOriginal<typeof api>()),
  loadAccount: vi.fn(),
  onUserChange: vi.fn(() => () => {})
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

  it('keeps the same link, and the focus, while the profile arrives', async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    vi.mocked(api.loadAccount).mockResolvedValue(account);
    renderWithProviders(<Header />);
    const link = screen.getByRole('link', { name: 'Account' });
    link.focus();
    await waitFor(() => expect(link).toHaveAccessibleName('Account: Ann'));
    expect(link).toHaveFocus();
  });

  it('follows a sign-out and a sign-in in another tab', async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    vi.mocked(api.loadAccount).mockResolvedValue(account);
    renderWithProviders(<Header />);
    await screen.findByRole('link', { name: 'Account: Ann' });
    const announce = vi.mocked(api.onUserChange).mock.lastCall?.[0];

    act(() => announce?.(null));
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument();

    const bob = { ...account, id: 'user-2', profile: { ...account.profile, display_name: 'Bob' } };
    vi.mocked(api.loadAccount).mockResolvedValue(bob);
    act(() => announce?.('user-2'));
    expect(await screen.findByRole('link', { name: 'Account: Bob' })).toBeInTheDocument();
  });

  it('stays a plain account button when the profile cannot be loaded', async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    vi.mocked(api.loadAccount).mockRejectedValue(new api.AccountError(0, 'failed', 'offline'));
    renderWithProviders(<Header />);
    await waitFor(() => expect(api.loadAccount).toHaveBeenCalled());
    expect(screen.getByRole('link', { name: 'Account' })).toBeInTheDocument();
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
