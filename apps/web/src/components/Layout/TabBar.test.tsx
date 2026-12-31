import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../../api/account';
import { SESSION_STORAGE_KEY } from '../../lib/accounts';
import { renderWithProviders, stubPhone } from '../../test/utils';
import { TabBar } from './TabBar';

vi.mock('../../api/account', async importOriginal => ({
  ...(await importOriginal<typeof api>()),
  loadAccount: vi.fn(),
  onUserChange: vi.fn(() => () => {})
}));

const tab = (name: string) => screen.getByRole('link', { name });

beforeEach(() => {
  stubPhone();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
});
afterEach(() => {
  localStorage.removeItem(SESSION_STORAGE_KEY);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('the tab bar', () => {
  it('leads everybody to the main sections', async () => {
    renderWithProviders(<TabBar />, { route: '/' });
    const links = within(screen.getByRole('navigation', { name: 'Main' })).getAllByRole('link');
    expect(links.map(link => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Weather', '/'],
      ['News', '/news'],
      ['Forum', '/forum'],
      ['Profile', '/account']
    ]);
    expect(tab('Weather')).toHaveAttribute('aria-current', 'page');
    await userEvent.click(tab('News'));
    expect(tab('News')).toHaveAttribute('aria-current', 'page');
    expect(tab('Weather')).not.toHaveAttribute('aria-current');
  });

  it.each([
    ['/search/703448', 'Weather'],
    ['/forum/one', 'Forum'],
    ['/account/friends', 'Profile']
  ])('knows that %s belongs to %s', (route, name) => {
    renderWithProviders(<TabBar />, { route });
    expect(tab(name)).toHaveAttribute('aria-current', 'true');
  });

  it('shows who is signed in, under the same name', async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{}');
    vi.mocked(api.loadAccount).mockResolvedValue({
      signedIn: true,
      id: 'me',
      email: 'ann@example.com',
      profile: { username: 'ann', display_name: 'Ann', avatar: null, visibility: 'everyone' },
      access: { status: 'active', suspended_until: null }
    });
    renderWithProviders(<TabBar />);
    expect(await screen.findByText('AN')).toBeInTheDocument();
    expect(tab('Profile')).toBeInTheDocument();
  });

  it('has no forum and no profile where they are not open', () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    renderWithProviders(<TabBar />);
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });
});
