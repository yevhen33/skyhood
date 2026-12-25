import axe from 'axe-core';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../../api/account';
import * as newsletterApi from '../../api/newsletter';
import * as peopleApi from '../../api/people';
import * as presenceApi from '../../api/presence';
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
  updateAvatar: vi.fn(),
  deleteAccount: vi.fn(),
  onUserChange: vi.fn(() => () => {})
}));

vi.mock('../../api/presence', async importOriginal => ({
  ...(await importOriginal<typeof presenceApi>()),
  loadOwnPresence: vi.fn(),
  savePresence: vi.fn()
}));

vi.mock('../../api/newsletter', () => ({
  loadNewsletterConsent: vi.fn(),
  saveNewsletterConsent: vi.fn()
}));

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

const SHOW = 'Show friends that I’m online';
const ONLY_CHOSEN = 'Only to chosen friends';
/** The online status has a button with the same name. */
const profileSave = () =>
  within(screen.getByRole('region', { name: 'Profile' })).getByRole('button', { name: 'Save' });

const account: api.SignedIn = {
  signedIn: true,
  id: 'user-1',
  email: 'ann@example.com',
  profile: { username: null, display_name: 'Ann', avatar: null, visibility: 'everyone' },
  access: { status: 'active', suspended_until: null }
};

function open(data: api.Account = account, { hasConsent = false } = {}) {
  vi.mocked(api.loadAccount).mockResolvedValue(data);
  vi.mocked(peopleApi.loadConnections).mockResolvedValue(CONNECTIONS);
  vi.mocked(newsletterApi.loadNewsletterConsent).mockResolvedValue(hasConsent);
  vi.mocked(presenceApi.loadOwnPresence).mockResolvedValue({
    setting: 'friends',
    onlyChosen: false,
    chosen: [],
    topic: 'presence:user-1:0'
  });
  // What is saved is what loads next.
  vi.mocked(presenceApi.savePresence).mockImplementation(async choice => {
    vi.mocked(presenceApi.loadOwnPresence).mockResolvedValue({
      ...choice,
      topic: 'presence:1'
    });
  });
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

  it('asks for news by email only when the person turns it on', async () => {
    vi.mocked(newsletterApi.saveNewsletterConsent).mockResolvedValueOnce();
    open();
    const news = await screen.findByRole('switch', { name: /Send me Skyhood news/ });
    expect(news).not.toBeChecked();
    expect(newsletterApi.saveNewsletterConsent).not.toHaveBeenCalled();
    await userEvent.click(news);
    expect(newsletterApi.saveNewsletterConsent).toHaveBeenCalledWith('user-1', true, 'en');
    expect(await screen.findByText('Saved')).toBeVisible();
    expect(news).toBeChecked();

    // Refused: still on, and the page says so.
    vi.mocked(newsletterApi.saveNewsletterConsent).mockRejectedValueOnce(new Error('offline'));
    await userEvent.click(news);
    expect(await screen.findByText(/That didn't work/)).toBeVisible();
    expect(news).toBeChecked();
  });

  it('says when the consent to news did not load', async () => {
    open();
    vi.mocked(newsletterApi.loadNewsletterConsent).mockRejectedValue(new Error('broken'));
    const card = await screen.findByRole('region', { name: 'News by email' });
    expect(await within(card).findByText(/That didn't work/)).toBeVisible();
    expect(within(card).queryByRole('switch')).not.toBeInTheDocument();
  });

  it.each([true, false])('lets a blocked person only withdraw (agreed: %s)', async hasConsent => {
    open({ ...account, access: { status: 'banned', suspended_until: null } }, { hasConsent });
    const news = await screen.findByRole('switch', { name: /Send me Skyhood news/ });
    if (hasConsent) expect(news).toBeEnabled();
    else expect(news).toBeDisabled();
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
      visibility: 'friends'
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
    await userEvent.click(screen.getByRole('switch', { name: 'Everyone signed in' }));
    await userEvent.click(save);
    expect(await screen.findByText('Saved')).toBeVisible();
    expect(api.updateProfile).toHaveBeenCalledWith('user-1', {
      displayName: 'Ann',
      username: 'sky_fan',
      visibility: 'friends'
    });
    expect(username).toHaveValue('sky_fan');
    expect(save).toBeDisabled();
    // Another change is not saved yet.
    await userEvent.click(screen.getByRole('switch', { name: 'Friends' }));
    expect(save).toBeEnabled();
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('shows the profile to nobody, to friends or to everyone', async () => {
    open();
    const friends = await screen.findByRole('switch', { name: 'Friends' });
    const everyone = screen.getByRole('switch', { name: 'Everyone signed in' });
    expect(everyone).toBeChecked();
    await userEvent.click(friends);
    expect(friends).not.toBeChecked();
    expect(everyone).not.toBeChecked();
    await userEvent.click(everyone);
    expect(friends).toBeChecked();
    expect(everyone).toBeChecked();
    // Back to what is saved.
    expect(profileSave()).toBeDisabled();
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

  it('saves who sees the online status, with the chosen friends', async () => {
    const user = userEvent.setup();
    open();
    const card = await screen.findByRole('region', { name: 'Online status' });
    expect(within(card).getByRole('switch', { name: SHOW })).toBeChecked();
    expect(within(card).getAllByRole('switch')).toHaveLength(2);
    expect(within(card).getByRole('button', { name: 'Save' })).toBeDisabled();

    await user.click(within(card).getByRole('switch', { name: ONLY_CHOSEN }));
    // Only friends, not people with a request.
    expect(within(card).getAllByRole('switch')).toHaveLength(3);
    await user.click(within(card).getByRole('switch', { name: 'Dan' }));
    await user.click(within(card).getByRole('button', { name: 'Save' }));
    expect(presenceApi.savePresence).toHaveBeenCalledWith({
      setting: 'chosen',
      onlyChosen: true,
      chosen: ['dan']
    });
    expect(await within(card).findByText('Saved')).toBeVisible();

    // It was about the previous choice.
    await user.click(within(card).getByRole('switch', { name: 'Dan' }));
    expect(within(card).queryByText('Saved')).not.toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Save' }));
    expect(await within(card).findByText('Saved')).toBeVisible();
    await user.click(within(card).getByRole('switch', { name: ONLY_CHOSEN }));
    expect(within(card).queryByText('Saved')).not.toBeInTheDocument();
  });

  it('still reports a failure when the online status choice changes meanwhile', async () => {
    let fail: (error: Error) => void = () => {};
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const user = userEvent.setup();
    open();
    vi.mocked(presenceApi.savePresence).mockReturnValue(
      new Promise((_resolve, reject) => (fail = reject))
    );
    const card = await screen.findByRole('region', { name: 'Online status' });
    await user.click(within(card).getByRole('switch', { name: ONLY_CHOSEN }));
    await user.click(within(card).getByRole('button', { name: 'Save' }));
    await user.click(within(card).getByRole('switch', { name: SHOW }));
    await waitFor(() => expect(within(card).getByRole('button', { name: 'Save' })).toBeDisabled());
    fail(new Error('offline'));
    expect(await within(card).findByText(/didn't work/i)).toBeVisible();
  });

  it('shows the online status again to the same friends, and follows another device', async () => {
    const user = userEvent.setup();
    const { queryClient } = open();
    const stored = {
      setting: 'chosen',
      onlyChosen: true,
      chosen: ['dan'],
      topic: 'presence:1'
    } as const;
    vi.mocked(presenceApi.loadOwnPresence).mockResolvedValue({ ...stored, chosen: ['dan'] });
    const card = await screen.findByRole('region', { name: 'Online status' });
    const show = within(card).getByRole('switch', { name: SHOW });
    await user.click(show);
    await user.click(show);
    expect(within(card).getByRole('switch', { name: ONLY_CHOSEN })).toBeChecked();
    expect(within(card).getByRole('button', { name: 'Save' })).toBeDisabled();

    vi.mocked(presenceApi.loadOwnPresence).mockResolvedValue({
      setting: 'nobody',
      onlyChosen: true,
      chosen: [],
      topic: 'presence:2'
    });
    await act(() => queryClient.invalidateQueries());
    await waitFor(() => expect(show).not.toBeChecked());
    // Nobody is chosen any more: still not all friends.
    await user.click(show);
    expect(within(card).getByRole('switch', { name: ONLY_CHOSEN })).toBeChecked();
  });

  it('is done saving when someone chosen is no friend any more', async () => {
    const user = userEvent.setup();
    open();
    vi.mocked(presenceApi.savePresence).mockImplementation(async choice => {
      vi.mocked(presenceApi.loadOwnPresence).mockResolvedValue({
        ...choice,
        chosen: [],
        topic: 'presence:1'
      });
    });
    const card = await screen.findByRole('region', { name: 'Online status' });
    await user.click(within(card).getByRole('switch', { name: ONLY_CHOSEN }));
    await user.click(within(card).getByRole('switch', { name: 'Dan' }));
    await user.click(within(card).getByRole('button', { name: 'Save' }));
    expect(await within(card).findByText('Saved')).toBeVisible();
    expect(within(card).getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(within(card).getByRole('switch', { name: 'Dan' })).not.toBeChecked();
  });

  it('hides the status and limits it to chosen friends in one save, with nobody chosen', async () => {
    const user = userEvent.setup();
    open();
    const card = await screen.findByRole('region', { name: 'Online status' });
    const show = within(card).getByRole('switch', { name: SHOW });
    await user.click(within(card).getByRole('switch', { name: ONLY_CHOSEN }));
    await user.click(show);
    await user.click(within(card).getByRole('button', { name: 'Save' }));
    expect(presenceApi.savePresence).toHaveBeenLastCalledWith({
      setting: 'nobody',
      onlyChosen: true,
      chosen: []
    });
    expect(await within(card).findByText('Saved')).toBeVisible();
    await user.click(show);
    expect(within(card).getByRole('switch', { name: ONLY_CHOSEN })).toBeChecked();
  });

  it('remembers the chosen friends while the status is hidden', async () => {
    const user = userEvent.setup();
    const { queryClient } = open();
    vi.mocked(presenceApi.loadOwnPresence).mockResolvedValue({
      setting: 'chosen',
      onlyChosen: true,
      chosen: ['dan'],
      topic: 'presence:1'
    });
    const card = await screen.findByRole('region', { name: 'Online status' });
    await act(() => queryClient.invalidateQueries());
    const show = within(card).getByRole('switch', { name: SHOW });
    await user.click(show);
    await user.click(within(card).getByRole('button', { name: 'Save' }));
    expect(presenceApi.savePresence).toHaveBeenLastCalledWith({
      setting: 'nobody',
      onlyChosen: true,
      chosen: ['dan']
    });
    expect(await within(card).findByText('Saved')).toBeVisible();

    await user.click(show);
    expect(within(card).getByRole('switch', { name: ONLY_CHOSEN })).toBeChecked();
    expect(within(card).getByRole('switch', { name: 'Dan' })).toBeChecked();
  });

  it('follows a profile changed on another device, but keeps what is being typed', async () => {
    const { queryClient } = open();
    await screen.findByDisplayValue('Ann');
    await userEvent.type(screen.getByRole('textbox', { name: /username/i }), 'sky');
    vi.mocked(api.loadAccount).mockResolvedValue({
      ...account,
      profile: { ...account.profile, visibility: 'nobody' }
    });
    await act(() => queryClient.invalidateQueries());
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Friends' })).not.toBeChecked());
    expect(screen.getByRole('textbox', { name: /username/i })).toHaveValue('sky');
  });

  it('has no online status setting for a restricted account', async () => {
    open({ ...account, access: { status: 'banned', suspended_until: null } });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('region', { name: 'Online status' })).not.toBeInTheDocument();
  });

  it('signs out', async () => {
    vi.mocked(api.signOut).mockResolvedValue();
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeVisible();
  });

  it('deletes the account only after a confirmation', async () => {
    vi.mocked(api.deleteAccount).mockRejectedValueOnce(new api.AccountError(502, 'failed', ''));
    vi.mocked(api.deleteAccount).mockResolvedValueOnce();
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/can’t be brought back/);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.deleteAccount).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    const confirm = screen.getByRole('button', { name: 'Delete forever' });
    await userEvent.click(confirm);
    expect(await screen.findByText(/didn't work/i)).toBeVisible();
    await userEvent.click(confirm);
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeVisible();
  });

  it('still says how the deletion went after the warning was closed and opened again', async () => {
    let fail: (error: Error) => void = () => {};
    vi.mocked(api.deleteAccount).mockReturnValue(new Promise((_, reject) => (fail = reject)));
    open();
    const openWarning = async () =>
      userEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    await openWarning();
    await userEvent.click(screen.getByRole('button', { name: 'Delete forever' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await openWarning();
    expect(screen.getByRole('button', { name: 'Delete forever' })).toBeDisabled();
    fail(new api.AccountError(502, 'failed', ''));
    expect(await screen.findByText(/didn't work/i)).toBeVisible();
  });

  it('follows a sign-out in another tab', async () => {
    const unsubscribe = vi.spyOn(push, 'dropLeftoverPush').mockResolvedValue();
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
    // Deleting it now would let the person start again with a clean record.
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument();
  });

  it('says nothing about a suspension that is over', async () => {
    open({ ...account, access: { status: 'suspended', suspended_until: '2020-01-01T00:00:00Z' } });
    await screen.findByDisplayValue('Ann');
    expect(screen.queryByText(/suspended until/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete account' })).toBeVisible();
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
    expect(screen.getByRole('link', { name: 'account page' })).toHaveAttribute('href', '/account');
    unmount();
    const about = renderWithProviders(<AppRoutes />, { route: '/about' });
    expect(await screen.findByText(/optional account/i)).toBeVisible();
    about.unmount();

    vi.stubEnv('VITE_SUPABASE_URL', '');
    renderWithProviders(<AppRoutes />, { route: '/privacy' });
    expect(await screen.findByText(/has no accounts/i)).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Your account' })).not.toBeInTheDocument();
  });

  it('picks a character and a background, saves them, and goes back to initials', async () => {
    const user = userEvent.setup();
    vi.mocked(api.updateAvatar).mockImplementation(async (_id, avatar) => ({
      ...account.profile,
      avatar
    }));
    open();
    const save = () => screen.getByRole('button', { name: 'Save avatar' });
    expect(await screen.findByRole('radiogroup', { name: 'Character' })).toBeVisible();
    // Initials until a character is picked, and nothing to save.
    expect(screen.queryByRole('radio', { checked: true, name: 'Winking' })).toBeNull();
    expect(save()).toBeDisabled();

    await user.click(screen.getByRole('radio', { name: 'Winking' }));
    // The first character gets the blue background.
    expect(screen.getByRole('radio', { name: 'Blue' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Amber' }));
    await user.click(save());
    expect(api.updateAvatar).toHaveBeenLastCalledWith('user-1', 'wink-amber');
    expect(await screen.findByText('Saved')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Back to initials' }));
    expect(screen.getByRole('radio', { name: 'Winking' })).not.toBeChecked();
    // The button is gone: the focus moves to the characters, and the old "Saved" goes too.
    expect(screen.getByRole('radio', { name: 'Smiling' })).toHaveFocus();
    expect(screen.queryByText('Saved')).toBeNull();
    await user.click(save());
    expect(api.updateAvatar).toHaveBeenLastCalledWith('user-1', null);
  });

  it('moves between characters with arrow keys', async () => {
    const user = userEvent.setup();
    open({ ...account, profile: { ...account.profile, avatar: 'calm-green' } });
    const calm = await screen.findByRole('radio', { name: 'Calm' });
    expect(calm).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Green' })).toBeChecked();
    calm.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Sleepy' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Green' })).toBeChecked();
  });

  it('shows the sections as tabs on phones, with the number of friend requests', async () => {
    open();
    const tabs = within(await screen.findByRole('navigation', { name: 'Account sections' }));
    expect(tabs.getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'page');
    expect(await tabs.findByRole('link', { name: 'Friends, 2 friend requests' })).toHaveAttribute(
      'href',
      '/account/friends'
    );
  });

  it('has a sidebar with the person and "Sign out" on wide screens', async () => {
    stubWide();
    vi.mocked(api.signOut).mockResolvedValue();
    open({ ...account, profile: { ...account.profile, username: 'ann', avatar: 'cool-navy' } });
    await screen.findByRole('navigation', { name: 'Account sections' });
    expect(screen.getByText('@ann', { selector: 'nav + div *' })).toBeVisible();
    // "Sign out" lives in the account menu; the account card no longer has its own.
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeVisible();
  });

  it('says why an account with an open report is kept', async () => {
    vi.mocked(api.deleteAccount).mockRejectedValue(new api.AccountError(409, 'reported', 'kept'));
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete forever' }));
    expect(await within(dialog).findByText(/looking at a report/)).toBeVisible();
  });
});
