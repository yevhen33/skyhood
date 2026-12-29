import axe from 'axe-core';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as accountApi from '../../api/account';
import * as api from '../../api/people';
import * as chatApi from '../../api/chat';
import * as presenceApi from '../../api/presence';
import { AppRoutes } from '../../app/AppRoutes';
import { LANGUAGES } from '../../i18n/languages';
import type { Connection } from '../../lib/peopleSchema';
import { useChatStore } from '../../store/chatStore';
import { useLanguageStore } from '../../store/languageStore';
import { renderWithProviders } from '../../test/utils';

vi.mock('../../api/chat', { spy: true });
vi.mock('../../api/account', async importOriginal => ({
  ...(await importOriginal<typeof accountApi>()),
  loadAccount: vi.fn(),
  signOut: vi.fn(),
  onUserChange: vi.fn(() => () => {})
}));
vi.mock('../../api/presence', async importOriginal => ({
  ...(await importOriginal<typeof presenceApi>()),
  loadPresenceFriends: vi.fn(),
  watchPresence: vi.fn()
}));
vi.mock('../../api/people', async importOriginal => ({
  ...(await importOriginal<typeof api>()),
  searchPeople: vi.fn(),
  loadConnections: vi.fn(),
  changeConnection: vi.fn(),
  reportPerson: vi.fn()
}));

const person = (id: string) => ({ id, username: id, display_name: id.toUpperCase() });
const connection = (id: string, relation: Connection['relation']): Connection => ({
  ...person(id),
  relation
});
const EVERYONE = [
  connection('ann', 'friend'),
  connection('bob', 'request_received'),
  connection('cat', 'request_sent'),
  connection('dan', 'blocked'),
  connection('eve', 'hidden_from'),
  connection('fay', 'friend'),
  connection('fay', 'hidden_from')
];

async function open(people: Connection[] = EVERYONE, route = '/account/friends') {
  vi.mocked(api.loadConnections).mockResolvedValue(people);
  const view = renderWithProviders(<AppRoutes />, { route });
  await screen.findByRole('region', { name: /your friends|ваші друзі|ваши друзья/i });
  return view;
}
const list = (name: string) => within(screen.getByRole('region', { name }));

/** Less common steps are in the "More" menu of the person. */
async function fromMenu(region: string, name: string, item: string) {
  await userEvent.click(list(region).getByRole('button', { name: `More for ${name}` }));
  await userEvent.click(list(region).getByRole('button', { name: item }));
}

async function search(query: string) {
  await userEvent.type(screen.getByRole('textbox', { name: 'Username' }), query);
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  useChatStore.getState().reset();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
  vi.mocked(api.changeConnection).mockResolvedValue();
  vi.mocked(api.reportPerson).mockResolvedValue();
  vi.mocked(presenceApi.loadPresenceFriends).mockResolvedValue([]);
  vi.mocked(presenceApi.watchPresence).mockReturnValue({ update: () => {}, stop: () => {} });
  vi.mocked(accountApi.loadAccount).mockResolvedValue({
    signedIn: true,
    id: 'me',
    email: 'me@example.com',
    profile: { username: 'me', display_name: 'Me', avatar: null, visibility: 'everyone' },
    access: { status: 'active', suspended_until: null }
  });
});
afterEach(() => vi.unstubAllEnvs());

describe('friends page', () => {
  it.each(LANGUAGES)('has no accessibility violations (%s)', async language => {
    useLanguageStore.setState({ language });
    const { container } = await open();
    const { violations } = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } }
    });
    expect(violations.map(violation => violation.id)).toEqual([]);
  });

  it('offers to sign in first', async () => {
    vi.mocked(accountApi.loadAccount).mockResolvedValue({ signedIn: false, signInFailed: false });
    renderWithProviders(<AppRoutes />, { route: '/account/friends' });
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeVisible();
    expect(api.loadConnections).not.toHaveBeenCalled();
  });

  it.each([
    ['Friend requests', /^Accept BOB/, 'accept', 'bob'],
    ['Friend requests', /^Decline BOB/, 'decline', 'bob'],
    ['Requests you sent', /^Cancel request CAT/, 'cancel', 'cat'],
    ['Your profile is hidden from', /^Show my profile EVE/, 'unhide', 'eve'],
    ['Blocked', /^Unblock DAN/, 'unblock', 'dan']
  ])('%s: %s', async (region, button, action, id) => {
    await open();
    await userEvent.click(list(region).getByRole('button', { name: button }));
    expect(api.changeConnection).toHaveBeenCalledWith(action, 'me', id);
    expect(await screen.findByText('Done')).toBeInTheDocument();
    expect(api.loadConnections).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['ANN', 'Hide my profile', 'hide', 'ann'],
    ['FAY', 'Show my profile', 'unhide', 'fay']
  ])('Your friends: %s, %s from the menu', async (name, item, action, id) => {
    await open();
    await fromMenu('Your friends', name, item);
    expect(api.changeConnection).toHaveBeenCalledWith(action, 'me', id);
    expect(await screen.findByText('Done')).toBeInTheDocument();
    // The menu closes and gives the focus back to its button.
    expect(list('Your friends').getByRole('button', { name: `More for ${name}` })).toHaveFocus();
  });

  it.each([
    ['Remove friend', /remove ann/i, 'unfriend'],
    ['Block', /block ann/i, 'block']
  ])('%s asks first', async (button, title, action) => {
    await open();
    await fromMenu('Your friends', 'ANN', button);
    const dialog = within(screen.getByRole('dialog', { name: title }));
    expect(api.changeConnection).not.toHaveBeenCalled();
    await userEvent.click(dialog.getByRole('button', { name: button }));
    expect(api.changeConnection).toHaveBeenCalledWith(action, 'me', 'ann');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows which friends are online, watching only those it may', async () => {
    const ann = { id: 'ann', topic: 'presence:ann:0' };
    vi.mocked(presenceApi.loadPresenceFriends).mockResolvedValue([ann]);
    const update = vi.fn();
    vi.mocked(presenceApi.watchPresence).mockImplementation(onChange => {
      onChange(new Set(['ann']));
      return { update, stop: () => {} };
    });
    await open();
    const friends = screen.getByRole('region', { name: 'Your friends' });
    expect(await within(friends).findByText('online')).toBeVisible();
    expect(within(friends).getAllByText('online')).toHaveLength(1);
    expect(update).toHaveBeenCalledWith([ann]);
  });

  it('shows only the friends list when there is nobody', async () => {
    await open([]);
    expect(screen.getByText(/no friends here yet/i)).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Blocked' })).not.toBeInTheDocument();
  });

  it('finds people and offers what fits', async () => {
    vi.mocked(api.searchPeople).mockResolvedValue(['ann', 'bob', 'cat', 'eve', 'new'].map(person));
    await open();
    await search('@abc');
    const found = list('Find people');
    expect(await found.findByText('Found: 5')).toBeVisible();
    expect(api.searchPeople).toHaveBeenCalledWith('abc', expect.anything());
    expect(found.getByText('Your friend')).toBeVisible();
    expect(found.getByText('Request sent')).toBeVisible();
    expect(found.getByRole('button', { name: /^Accept BOB/ })).toBeVisible();
    expect(found.getAllByRole('button', { name: /^Add friend/ })).toHaveLength(2);
    expect(found.getAllByRole('button', { name: /^More for/ })).toHaveLength(5);
    await userEvent.click(found.getByRole('button', { name: /^Add friend NEW/ }));
    expect(api.changeConnection).toHaveBeenCalledWith('ask', 'me', 'new');
  });

  it('does not spend a search on a short query', async () => {
    await open();
    await search('@ab');
    expect(screen.getByRole('textbox', { name: 'Username' })).toHaveAccessibleDescription(
      /at least 3/i
    );
    expect(api.searchPeople).not.toHaveBeenCalled();
  });

  it('says when nobody was found and when the limit is reached', async () => {
    vi.mocked(api.searchPeople).mockResolvedValueOnce([]);
    await open();
    await search('abc');
    expect(await screen.findByText(/nobody found/i)).toBeVisible();
    vi.mocked(api.searchPeople).mockRejectedValueOnce(
      new api.PeopleError(429, 'too_many_requests')
    );
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText(/too many attempts/i)).toBeVisible();
  });

  it('explains a failed action and reloads the lists', async () => {
    vi.mocked(api.changeConnection).mockRejectedValue(
      new api.PeopleError(404, 'request_not_found')
    );
    await open();
    await userEvent.click(screen.getByRole('button', { name: /^Accept BOB/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not available/i);
    expect(api.loadConnections).toHaveBeenCalledTimes(2);
  });

  it('can load the lists again after a failure', async () => {
    vi.mocked(api.loadConnections).mockRejectedValueOnce(new api.PeopleError(500, 'x'));
    vi.mocked(api.loadConnections).mockResolvedValueOnce(EVERYONE);
    renderWithProviders(<AppRoutes />, { route: '/account/friends' });
    await userEvent.click(await screen.findByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('region', { name: 'Your friends' })).toBeVisible();
  });

  it('opens an invite link in the search, once', async () => {
    vi.mocked(api.searchPeople).mockResolvedValue([person('new')]);
    await open(EVERYONE, '/account/friends?add=new_one');
    expect(await screen.findByRole('button', { name: /^Add friend NEW/ })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Username' })).toHaveValue('new_one');
    expect(api.searchPeople).toHaveBeenCalledTimes(1);
    expect(api.searchPeople).toHaveBeenCalledWith('new_one', expect.anything());
  });

  it('scrolls many friends inside the card, and finds one by name', async () => {
    const many = Array.from({ length: 150 }, (_, index) => connection(`f${index}`, 'friend'));
    vi.mocked(presenceApi.loadPresenceFriends).mockResolvedValue([{ id: 'f140', topic: 'x' }]);
    let goOnline: (ids: string[]) => void = () => {};
    vi.mocked(presenceApi.watchPresence).mockImplementation(onChange => {
      goOnline = ids => act(() => onChange(new Set(ids)));
      return { update: () => {}, stop: () => {} };
    });
    await open(many);
    const friends = list('Your friends');
    const names = () => friends.getAllByRole('listitem').map(row => row.textContent);
    expect(names()).toHaveLength(150);
    expect(friends.getByRole('list')).toHaveClass('overflow-y-auto');
    // By name, with numbers in their order.
    expect(names()[2]).toMatch(/^F2F2@f2/);
    await waitFor(() => expect(presenceApi.watchPresence).toHaveBeenCalled());
    goOnline(['f140']);
    expect(names()[0]).toMatch(/F140.*online/);

    // Nobody moves while somebody is on a row.
    const second = friends.getByRole('button', { name: 'More for F1' });
    act(() => second.focus());
    goOnline(['f140', 'f9']);
    expect(names()[1]).toMatch(/F0/);
    expect(second).toHaveFocus();
    act(() => second.blur());
    expect(names()[0]).toMatch(/F9.*online/);

    // Safari doesn't focus a clicked button: an open menu holds the order too, until a touch elsewhere.
    fireEvent.pointerDown(second);
    fireEvent.click(second);
    goOnline(['f140', 'f9', 'f3']);
    expect(names()[0]).toMatch(/F9.*online/);
    fireEvent.pointerDown(document.body);
    expect(names()[0]).toMatch(/F3.*online/);

    await userEvent.type(friends.getByRole('textbox', { name: 'Find a friend' }), '@F14');
    expect(friends.getByRole('status')).toHaveTextContent('Found: 11');
    expect(names()).toHaveLength(11);
    await userEvent.type(friends.getByRole('textbox', { name: 'Find a friend' }), 'zz');
    expect(friends.getByRole('status')).toHaveTextContent('No friend with this name');
    await userEvent.clear(friends.getByRole('textbox', { name: 'Find a friend' }));

    expect(names()).toHaveLength(150);
  });

  it('puts friends who come online first again after a friend was removed', async () => {
    let goOnline: (ids: string[]) => void = () => {};
    vi.mocked(presenceApi.watchPresence).mockImplementation(onChange => {
      goOnline = ids => act(() => onChange(new Set(ids)));
      return { update: () => {}, stop: () => {} };
    });
    const { queryClient } = await open([connection('ann', 'friend'), connection('fay', 'friend')]);
    const names = () =>
      list('Your friends')
        .getAllByRole('listitem')
        .map(row => row.textContent);
    act(() => screen.getByRole('button', { name: 'More for ANN' }).focus());
    vi.mocked(api.loadConnections).mockResolvedValue([
      connection('bob', 'friend'),
      connection('fay', 'friend')
    ]);
    // The row goes away together with the focus, and no blur event says so.
    await act(() => queryClient.invalidateQueries());
    await waitFor(() => expect(names()[0]).toMatch(/BOB/));
    goOnline(['fay']);
    expect(names()[0]).toMatch(/FAY/);
  });

  it('has nothing extra with a few friends', async () => {
    await open(Array.from({ length: 10 }, (_, index) => connection(`f${index}`, 'friend')));
    expect(screen.queryByRole('textbox', { name: 'Find a friend' })).not.toBeInTheDocument();
    expect(list('Your friends').getByRole('list')).not.toHaveClass('overflow-y-auto');
  });

  it('leads to the invite link on the profile while there are no friends', async () => {
    renderWithProviders(<AppRoutes />, { route: '/account/friends' });
    vi.mocked(api.loadConnections).mockResolvedValue([]);
    const link = await screen.findByRole('link', { name: 'your profile' });
    expect(link).toHaveAttribute('href', '/account');
    expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument();
  });

  it('offers a chat only with the friends who are online', async () => {
    vi.mocked(chatApi.requestChat).mockResolvedValue('sent');
    vi.mocked(presenceApi.loadPresenceFriends).mockResolvedValue([
      { id: 'fay', topic: 'presence:fay:0' }
    ]);
    vi.mocked(presenceApi.watchPresence).mockImplementation(onChange => {
      onChange(new Set(['fay']));
      return { update: () => {}, stop: () => {} };
    });
    await open();
    expect(await list('Your friends').findByText('online')).toBeVisible();
    // The inbox isn't there yet, so the answer would get lost.
    expect(screen.queryByRole('button', { name: /^Message/ })).not.toBeInTheDocument();
    act(() => useChatStore.setState({ isReady: true }));
    const message = await list('Your friends').findByRole('button', { name: /^Message/ });
    expect(list('Your friends').getAllByRole('button', { name: /^Message/ })).toHaveLength(1);
    await userEvent.click(message);
    expect(chatApi.requestChat).toHaveBeenCalledExactlyOnceWith('fay');
  });

  it('ends the chat with a person at once when they are blocked', async () => {
    useChatStore.setState({ connectedWith: 'fay', status: 'connected' });
    vi.mocked(api.changeConnection).mockReturnValue(new Promise(() => {}));
    await open();
    await fromMenu('Your friends', 'FAY', 'Block');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Block' })
    );
    expect(useChatStore.getState().connectedWith).toBeNull();
  });

  it('keeps the last chat partner blockable after they have removed the user', async () => {
    useChatStore.setState({ lastPartner: person('gus') });
    await open();
    await fromMenu('Last chat', 'GUS', 'Block');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Block' })
    );
    expect(api.changeConnection).toHaveBeenCalledWith('block', expect.anything(), 'gus');
  });

  it('does not list the last chat partner twice', async () => {
    useChatStore.setState({ lastPartner: person('ann') });
    await open();
    expect(screen.queryByRole('region', { name: 'Last chat' })).not.toBeInTheDocument();
  });

  it('reports a person with a reason, and blocks them when asked', async () => {
    await open();
    await fromMenu('Friend requests', 'BOB', 'Report');
    const dialog = within(screen.getByRole('dialog', { name: 'Report BOB' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Send report' }));
    expect(dialog.getByRole('radiogroup')).toHaveAccessibleDescription(/choose what happened/i);
    expect(api.reportPerson).not.toHaveBeenCalled();

    await userEvent.click(dialog.getByRole('radio', { name: 'Spam or ads' }));
    await userEvent.type(dialog.getByRole('textbox', { name: 'Details' }), '  links ');
    await userEvent.click(dialog.getByRole('checkbox', { name: /also block/i }));
    await userEvent.click(dialog.getByRole('button', { name: 'Send report' }));
    expect(await dialog.findByText(/report has been sent/i)).toHaveFocus();
    expect(api.reportPerson).toHaveBeenCalledWith('bob', 'spam', 'links');
    expect(api.changeConnection).toHaveBeenCalledWith('block', 'me', 'bob');
    await userEvent.click(dialog.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('reports a blocked person without offering to block them again', async () => {
    await open();
    await fromMenu('Blocked', 'DAN', 'Report');
    const dialog = within(screen.getByRole('dialog', { name: 'Report DAN' }));
    expect(dialog.queryByRole('checkbox')).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole('radio', { name: /spam/i }));
    await userEvent.click(dialog.getByRole('button', { name: 'Send report' }));
    expect(await dialog.findByText(/report has been sent/i)).toHaveFocus();
    expect(api.reportPerson).toHaveBeenCalledWith('dan', 'spam', '');
  });

  it('says when a report was not sent, and does not block', async () => {
    vi.mocked(api.reportPerson).mockRejectedValue(new api.PeopleError(429, 'too_many_requests'));
    await open();
    await fromMenu('Your friends', 'ANN', 'Report');
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('radio', { name: 'Something else' }));
    await userEvent.click(dialog.getByRole('checkbox', { name: /also block/i }));
    await userEvent.click(dialog.getByRole('button', { name: 'Send report' }));
    expect(await dialog.findByText(/too many attempts/i)).toBeVisible();
    expect(api.changeConnection).not.toHaveBeenCalled();
  });
});
