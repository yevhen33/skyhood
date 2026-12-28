import axe from 'axe-core';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as api from '../../api/account';
import * as newsletterApi from '../../api/newsletter';
import * as peopleApi from '../../api/people';
import * as presenceApi from '../../api/presence';
import type { Connection } from '../../lib/peopleSchema';
import { AppRoutes } from '../../app/AppRoutes';
import { LANGUAGES } from '../../i18n/languages';
import { useLanguageStore } from '../../store/languageStore';
import { renderWithProviders } from '../../test/utils';

vi.mock('../../api/account', async importOriginal => ({
  ...(await importOriginal<typeof api>()),
  loadAccount: vi.fn(),
  updateVisibility: vi.fn(),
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

const SHOW = 'Show friends that I’m online';
const ONLY_CHOSEN = 'Only to chosen friends';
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
  return renderWithProviders(<AppRoutes />, { route: '/account/settings' });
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

describe('account settings', () => {
  it.each(LANGUAGES)('has no accessibility violations (%s)', async language => {
    useLanguageStore.setState({ language });
    const { container } = open();
    await screen.findByText('ann@example.com');
    const { violations } = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } }
    });
    expect(violations.map(violation => violation.id)).toEqual([]);
  });

  it('offers to sign in first', async () => {
    open({ signedIn: false, signInFailed: false });
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument();
  });

  it('does not offer a suspended person to delete the account', async () => {
    open({ ...account, access: { status: 'suspended', suspended_until: '2099-01-01T00:00:00Z' } });
    expect(await screen.findByText(/suspended until/i)).toBeVisible();
    // Deleting it now would let the person start again with a clean record.
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument();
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

  it('saves who sees the profile: nobody, friends or everyone', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(api.updateVisibility).mockRejectedValueOnce(new api.AccountError(500, 'failed', ''));
    vi.mocked(api.updateVisibility).mockResolvedValueOnce({
      ...account.profile,
      visibility: 'nobody'
    });
    open();
    const card = within(await screen.findByRole('region', { name: 'Who can see your profile' }));
    const friends = card.getByRole('switch', { name: 'Friends' });
    const everyone = card.getByRole('switch', { name: 'Everyone signed in' });
    const save = card.getByRole('button', { name: 'Save' });
    expect(everyone).toBeChecked();
    await userEvent.click(friends);
    expect(friends).not.toBeChecked();
    expect(everyone).not.toBeChecked();
    await userEvent.click(everyone);
    expect(friends).toBeChecked();
    expect(everyone).toBeChecked();
    // Back to what is saved.
    expect(save).toBeDisabled();

    await userEvent.click(friends);
    await userEvent.click(save);
    expect(await card.findByText(/didn't work/i)).toBeVisible();
    expect(friends).not.toBeChecked();
    await userEvent.click(save);
    expect(await card.findByText('Saved')).toBeVisible();
    expect(api.updateVisibility).toHaveBeenLastCalledWith('user-1', 'nobody');
    expect(friends).not.toBeChecked();
    expect(save).toBeDisabled();
  });

  it('takes no change of who sees the profile while it is being saved', async () => {
    vi.mocked(api.updateVisibility).mockReturnValue(new Promise(() => {}));
    open();
    const card = within(await screen.findByRole('region', { name: 'Who can see your profile' }));
    await userEvent.click(card.getByRole('switch', { name: 'Friends' }));
    await userEvent.click(card.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(card.getByRole('switch', { name: 'Friends' })).toBeDisabled());
    expect(card.getByRole('switch', { name: 'Everyone signed in' })).toBeDisabled();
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

  it('scrolls a long list of friends to choose from, with the chosen first', async () => {
    const user = userEvent.setup();
    open();
    vi.mocked(peopleApi.loadConnections).mockResolvedValue(
      Array.from({ length: 150 }, (_, index) => ({
        id: `f${index}`,
        username: `f${index}`,
        display_name: `F${index}`,
        relation: 'friend' as const
      }))
    );
    vi.mocked(presenceApi.loadOwnPresence).mockResolvedValue({
      setting: 'chosen',
      onlyChosen: true,
      chosen: ['f140'],
      topic: 'presence:1'
    });
    const card = within(await screen.findByRole('region', { name: 'Online status' }));
    const group = within(await card.findByRole('group', { name: 'Friends who see it' }));
    expect(group.getByRole('list')).toHaveClass('overflow-y-auto');
    expect(group.getAllByRole('switch')[0]).toBe(group.getByRole('switch', { name: 'F140' }));
    // Enter in the field filters only; it doesn't save.
    await user.type(group.getByRole('textbox', { name: 'Find a friend' }), 'f77{Enter}');
    await user.click(group.getByRole('switch', { name: 'F77' }));
    expect(presenceApi.savePresence).not.toHaveBeenCalled();
    await user.click(card.getByRole('button', { name: 'Save' }));
    expect(presenceApi.savePresence).toHaveBeenCalledWith({
      setting: 'chosen',
      onlyChosen: true,
      chosen: ['f140', 'f77']
    });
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

  it('has no online status setting for a restricted account', async () => {
    open({ ...account, access: { status: 'banned', suspended_until: null } });
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('region', { name: 'Online status' })).not.toBeInTheDocument();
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

  it('says nothing about a suspension that is over', async () => {
    open({ ...account, access: { status: 'suspended', suspended_until: '2020-01-01T00:00:00Z' } });
    await screen.findByText('ann@example.com');
    expect(screen.queryByText(/suspended until/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete account' })).toBeVisible();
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

  it('says why an account with an open report is kept', async () => {
    vi.mocked(api.deleteAccount).mockRejectedValue(new api.AccountError(409, 'reported', 'kept'));
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete forever' }));
    expect(await within(dialog).findByText(/looking at a report/)).toBeVisible();
  });
});
