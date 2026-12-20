import axe from 'axe-core';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as accountApi from '../../api/account';
import * as api from '../../api/people';
import { AppRoutes } from '../../app/AppRoutes';
import { LANGUAGES } from '../../i18n/languages';
import type { Connection } from '../../lib/peopleSchema';
import { useLanguageStore } from '../../store/languageStore';
import { renderWithProviders } from '../../test/utils';

vi.mock('../../api/account', async importOriginal => ({
  ...(await importOriginal<typeof accountApi>()),
  loadAccount: vi.fn(),
  signOut: vi.fn(),
  onSignedOut: vi.fn(() => () => {})
}));
vi.mock('../../api/people', async importOriginal => ({
  ...(await importOriginal<typeof api>()),
  searchPeople: vi.fn(),
  loadConnections: vi.fn(),
  changeConnection: vi.fn()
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

async function open(people: Connection[] = EVERYONE) {
  vi.mocked(api.loadConnections).mockResolvedValue(people);
  const view = renderWithProviders(<AppRoutes />, { route: '/account/friends' });
  await screen.findByRole('region', { name: /your friends|ваші друзі|ваши друзья/i });
  return view;
}
const list = (name: string) => within(screen.getByRole('region', { name }));

async function search(query: string) {
  await userEvent.type(screen.getByRole('textbox', { name: 'Username' }), query);
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
  vi.mocked(api.changeConnection).mockResolvedValue();
  vi.mocked(accountApi.loadAccount).mockResolvedValue({
    signedIn: true,
    id: 'me',
    email: 'me@example.com',
    profile: { username: 'me', display_name: 'Me', visibility: 'everyone' },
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
    ['Your friends', /^Hide my profile ANN/, 'hide', 'ann'],
    ['Your friends', /^Show my profile FAY/, 'unhide', 'fay'],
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
    ['Remove friend', /remove ann/i, 'unfriend'],
    ['Block', /block ann/i, 'block']
  ])('%s asks first', async (button, title, action) => {
    await open();
    await userEvent.click(
      list('Your friends').getByRole('button', { name: new RegExp(`^${button} ANN`) })
    );
    const dialog = within(screen.getByRole('dialog', { name: title }));
    expect(api.changeConnection).not.toHaveBeenCalled();
    await userEvent.click(dialog.getByRole('button', { name: button }));
    expect(api.changeConnection).toHaveBeenCalledWith(action, 'me', 'ann');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
});
