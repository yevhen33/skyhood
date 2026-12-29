import axe from 'axe-core';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../../api/account';
import * as alertsApi from '../../api/alerts';
import * as peopleApi from '../../api/people';
import * as leftoverPush from '../../lib/leftoverPush';
import * as push from '../../lib/push';
import type { Connection } from '../../lib/peopleSchema';
import { AppRoutes } from '../../app/AppRoutes';
import { LANGUAGES } from '../../i18n/languages';
import { useLanguageStore } from '../../store/languageStore';
import { renderWithProviders } from '../../test/utils';

vi.mock('../../api/account', async importOriginal => ({
  ...(await importOriginal<typeof api>()),
  loadAccount: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOut: vi.fn(),
  updateProfile: vi.fn(),
  onUserChange: vi.fn(() => () => {})
}));

vi.mock('../../api/alerts', { spy: true });
vi.mock('../../lib/leftoverPush', { spy: true });
vi.mock('../../lib/push', { spy: true });
vi.mock('../../api/people', async importOriginal => ({
  ...(await importOriginal<typeof peopleApi>()),
  loadConnections: vi.fn()
}));

const CONNECTIONS: Connection[] = [
  { id: 'bob', username: 'bob', display_name: 'Bob', relation: 'request_received' },
  { id: 'cat', username: 'cat', display_name: 'Cat', relation: 'request_received' },
  { id: 'dan', username: 'dan', display_name: 'Dan', relation: 'friend' }
];

/** Wider than Tailwind's `lg`: the sections are in a sidebar. */
function stubWide() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {}
  }));
}

const profileSave = () => screen.getByRole('button', { name: 'Save' });

const account: api.SignedIn = {
  signedIn: true,
  id: 'user-1',
  email: 'ann@example.com',
  profile: { username: null, display_name: 'Ann', avatar: null, visibility: 'everyone' },
  access: { status: 'active', suspended_until: null }
};

function open(data: api.Account = account) {
  vi.mocked(api.loadAccount).mockResolvedValue(data);
  vi.mocked(peopleApi.loadConnections).mockResolvedValue(CONNECTIONS);
  return renderWithProviders(<AppRoutes />, { route: '/account' });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('account page', () => {
  it.each(LANGUAGES)('has no accessibility violations (%s)', async language => {
    useLanguageStore.setState({ language });
    const { container } = open();
    await screen.findByDisplayValue('Ann');
    const { violations } = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } }
    });
    expect(violations.map(violation => violation.id)).toEqual([]);
  });

  it('signs in with Google and says when that failed', async () => {
    vi.mocked(api.signInWithGoogle).mockRejectedValue(new api.AccountError(0, 'failed', 'offline'));
    open({ signedIn: false, signInFailed: true });
    expect(await screen.findByText(/you are not signed in/i)).toBeVisible();
    // The age and the terms are in view before anyone signs in.
    expect(screen.getByText(/you are at least 16/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'terms of use' })).toHaveAttribute('href', '/terms');
    await userEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(api.signInWithGoogle).toHaveBeenCalledWith('/account');
    expect(await screen.findByText(/you are not signed in/i)).toBeVisible();
  });

  it('checks the profile before saving, then shows what was saved', async () => {
    vi.mocked(api.updateProfile).mockResolvedValue({
      username: 'sky_fan',
      display_name: 'Ann',
      avatar: null,
      visibility: 'everyone'
    });
    open();
    await screen.findByDisplayValue('Ann');
    const save = profileSave();
    const username = screen.getByRole('textbox', { name: /username/i });
    // Nothing to save yet.
    expect(save).toBeDisabled();
    await userEvent.type(username, 'a');
    await userEvent.click(save);
    expect(username).toHaveAccessibleDescription(/use 3 to 20 latin letters/i);
    expect(api.updateProfile).not.toHaveBeenCalled();

    await userEvent.clear(username);
    await userEvent.type(username, ' Sky_Fan ');
    await userEvent.click(save);
    expect(await screen.findByText('Saved')).toBeVisible();
    expect(api.updateProfile).toHaveBeenCalledWith('user-1', {
      displayName: 'Ann',
      username: 'sky_fan'
    });
    expect(username).toHaveValue('sky_fan');
    expect(save).toBeDisabled();
    // Another change is not saved yet.
    await userEvent.type(username, '2');
    expect(save).toBeEnabled();
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('shows the own invite link and copies it', async () => {
    const writeText = vi.fn(async (_text: string) => {});
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    open({ ...account, profile: { ...account.profile, username: 'me' } });
    const link = `${window.location.origin}/account/friends?add=me`;
    expect(await screen.findByRole('textbox', { name: /send it to a friend/i })).toHaveValue(link);
    await userEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(await screen.findByText('Copied')).toBeVisible();
    expect(writeText).toHaveBeenCalledWith(link);

    writeText.mockRejectedValueOnce(new Error('denied'));
    await userEvent.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(await screen.findByText(/select the link/i)).toBeVisible();
    vi.unstubAllGlobals();
  });

  it('does not call a new link copied after the username has changed', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: async () => {} } });
    const profile = { ...account.profile, username: 'ann' };
    vi.mocked(api.updateProfile).mockResolvedValue({ ...profile, username: 'ann2' });
    open({ ...account, profile });
    await userEvent.click(await screen.findByRole('button', { name: 'Copy link' }));
    expect(await screen.findByText('Copied')).toBeVisible();
    await userEvent.type(screen.getByRole('textbox', { name: /^username/i }), '2');
    await userEvent.click(profileSave());
    expect(await screen.findByDisplayValue(/add=ann2$/)).toBeVisible();
    expect(screen.queryByText('Copied')).not.toBeInTheDocument();
  });

  it('brings the weather warnings up to date', async () => {
    vi.spyOn(push, 'isPushEnabled').mockReturnValue(true);
    vi.spyOn(push, 'currentPushEndpoint').mockResolvedValue(null);
    const stored: alertsApi.AlertSettings = {
      kinds: ['storm'],
      quietFrom: '22:00',
      quietTo: '07:00',
      timeZone: 'Pacific/Apia',
      language: 'uk',
      temperatureUnit: 'celsius',
      windUnit: 'ms',
      places: []
    };
    vi.spyOn(alertsApi, 'loadAlerts').mockResolvedValue({ settings: stored, endpoints: [] });
    const save = vi.spyOn(alertsApi, 'saveAlerts').mockResolvedValue();
    open();
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ timeZone, language: 'en' }))
    );
  });

  it('cannot be cancelled once the sign-out has started', async () => {
    vi.mocked(api.signOut).mockReturnValue(new Promise(() => {}));
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Sign out' }));
    expect(await dialog.findByText('Signing out…')).toBeVisible();
    expect(dialog.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('asks for a username before giving a link', async () => {
    open();
    expect(await screen.findByText(/choose a username to get a link/i)).toBeVisible();
  });

  it('says when the username is taken', async () => {
    vi.mocked(api.updateProfile).mockRejectedValue(new api.AccountError(409, 'usernameTaken', ''));
    open({ ...account, profile: { ...account.profile, username: 'sky_fan' } });
    await userEvent.type(await screen.findByRole('textbox', { name: /username/i }), '2');
    await userEvent.click(profileSave());
    const username = screen.getByRole('textbox', { name: /username/i });
    await vi.waitFor(() => expect(username).toHaveAccessibleDescription(/is taken/i));
    expect(username).toHaveFocus();
    expect(screen.queryByText(/didn't work/i)).not.toBeInTheDocument();
  });

  it.each([
    ['usernameReserved', /username/i],
    ['nameReserved', /^name/i]
  ] as const)('says at the field when saving fails with %s', async (code, label) => {
    vi.mocked(api.updateProfile).mockRejectedValue(new api.AccountError(400, code, ''));
    open({ ...account, profile: { ...account.profile, username: 'sky_fan' } });
    await userEvent.type(await screen.findByRole('textbox', { name: /username/i }), '2');
    await userEvent.click(profileSave());
    const field = screen.getByRole('textbox', { name: label });
    await vi.waitFor(() =>
      expect(field).toHaveAccessibleDescription(/looks like the skyhood team/i)
    );
    expect(field).toHaveFocus();
    expect(screen.queryByText(/didn't work/i)).not.toBeInTheDocument();
  });

  it('says when saving failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(api.updateProfile).mockRejectedValue(new api.AccountError(500, 'failed', ''));
    open({ ...account, profile: { ...account.profile, username: 'sky_fan' } });
    await userEvent.type(await screen.findByRole('textbox', { name: /username/i }), '2');
    await userEvent.click(profileSave());
    expect(await screen.findByText(/didn't work/i)).toBeVisible();
  });

  it('follows a profile changed on another device, but keeps what is being typed', async () => {
    const { queryClient } = open();
    await screen.findByDisplayValue('Ann');
    await userEvent.type(screen.getByRole('textbox', { name: /username/i }), 'sky');
    vi.mocked(api.loadAccount).mockResolvedValue({
      ...account,
      profile: { ...account.profile, display_name: 'Anna' }
    });
    await act(() => queryClient.invalidateQueries());
    expect(await screen.findByDisplayValue('Anna')).toBeVisible();
    expect(screen.getByRole('textbox', { name: /username/i })).toHaveValue('sky');
  });

  it('signs out only after a confirmation, and says when that failed', async () => {
    vi.mocked(api.signOut).mockRejectedValueOnce(new api.AccountError(500, 'failed', ''));
    vi.mocked(api.signOut).mockResolvedValueOnce();
    open();
    const signOut = await screen.findByRole('button', { name: 'Sign out' });
    await userEvent.click(signOut);
    expect(screen.getByRole('dialog', { name: 'Sign out?' })).toHaveTextContent(/warnings stop/);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.signOut).not.toHaveBeenCalled();

    await userEvent.click(signOut);
    const confirm = within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' });
    await userEvent.click(confirm);
    expect(await screen.findByText(/didn't work/i)).toBeVisible();
    await userEvent.click(confirm);
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeVisible();
  });

  it('follows a sign-out in another tab', async () => {
    const unsubscribe = vi.spyOn(leftoverPush, 'dropLeftoverPush').mockResolvedValue();
    open();
    await screen.findByDisplayValue('Ann');
    const announce = vi.mocked(api.onUserChange).mock.lastCall?.[0];
    unsubscribe.mockClear();
    act(() => announce?.(null));
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeVisible();
    // The weather warnings of the account stop too.
    expect(unsubscribe).toHaveBeenCalled();
  });

  it.each([
    [{ status: 'banned', suspended_until: null }, /account is blocked/i],
    [
      { status: 'suspended', suspended_until: '2099-01-01T00:00:00Z' },
      /suspended until .*20(98|99)/i
    ]
  ] as const)('explains %o', async (access, title) => {
    open({ ...account, access });
    expect(await screen.findByText(title)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeVisible();
  });

  it('can be loaded again after a failure', async () => {
    vi.mocked(api.loadAccount).mockRejectedValueOnce(new api.AccountError(400, 'failed', ''));
    open();
    await userEvent.click(await screen.findByRole('button', { name: /try again/i }));
    expect(await screen.findByDisplayValue('Ann')).toBeVisible();
  });
});

describe('builds with and without accounts', () => {
  it('without Supabase there is no account page', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    open();
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeVisible();
    expect(api.loadAccount).not.toHaveBeenCalled();
  });

  it('the Privacy and About pages mention accounts only where they exist', async () => {
    const { unmount } = renderWithProviders(<AppRoutes />, { route: '/privacy' });
    expect(await screen.findByRole('heading', { name: 'Your account' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'account settings' })).toHaveAttribute(
      'href',
      '/account/settings'
    );
    unmount();
    const about = renderWithProviders(<AppRoutes />, { route: '/about' });
    expect(await screen.findByText(/optional account/i)).toBeVisible();
    about.unmount();

    vi.stubEnv('VITE_SUPABASE_URL', '');
    renderWithProviders(<AppRoutes />, { route: '/privacy' });
    expect(await screen.findByText(/has no accounts/i)).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Your account' })).not.toBeInTheDocument();
  });

  it('shows the sections as tabs on phones, with the number of friend requests', async () => {
    open();
    const tabs = within(await screen.findByRole('navigation', { name: 'Account sections' }));
    expect(tabs.getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page');
    expect(await tabs.findByRole('link', { name: 'Friends, 2 friend requests' })).toHaveAttribute(
      'href',
      '/account/friends'
    );
    expect(tabs.getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'href',
      '/account/settings'
    );
  });

  it('has a sidebar with the person and "Sign out" on wide screens', async () => {
    stubWide();
    vi.mocked(api.signOut).mockResolvedValue();
    open({ ...account, profile: { ...account.profile, username: 'ann', avatar: 'cool-navy' } });
    await screen.findByRole('navigation', { name: 'Account sections' });
    expect(screen.getByText('@ann', { selector: 'nav + div *' })).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Sign out' })).toHaveLength(1);
  });
});
