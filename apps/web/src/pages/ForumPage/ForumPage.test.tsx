import axe from 'axe-core';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { QueryClient } from '@tanstack/react-query';
import * as accountApi from '../../api/account';
import * as api from '../../api/forum';
import * as weatherApi from '../../api/openMeteo';
import * as peopleApi from '../../api/people';
import * as presenceApi from '../../api/presence';
import { AppRoutes } from '../../app/AppRoutes';
import { LANGUAGES } from '../../i18n/languages';
import type { ForumReply, ForumSection, ForumThread, Suggestion } from '../../lib/forumSchema';
import { useLanguageStore } from '../../store/languageStore';
import { makeNewsResponse } from '../../test/fixtures';
import {
  createTestQueryClient,
  jsonResponse,
  mockFetch,
  renderWithProviders
} from '../../test/utils';

vi.mock('../../api/account', async importOriginal => ({
  ...(await importOriginal<typeof accountApi>()),
  loadAccount: vi.fn(),
  onUserChange: vi.fn(() => () => {})
}));
vi.mock('../../api/presence', async importOriginal => ({
  ...(await importOriginal<typeof presenceApi>()),
  loadPresenceFriends: vi.fn(),
  watchPresence: vi.fn()
}));
vi.mock('../../api/people', async importOriginal => ({
  ...(await importOriginal<typeof peopleApi>()),
  loadConnections: vi.fn(),
  changeConnection: vi.fn()
}));
vi.mock('../../api/openMeteo', async importOriginal => ({
  ...(await importOriginal<typeof weatherApi>()),
  getCurrentWeather: vi.fn()
}));
vi.mock('../../api/forum', async importOriginal => ({
  ...(await importOriginal<typeof api>()),
  loadFeed: vi.fn(),
  loadThread: vi.fn(),
  loadReplies: vi.fn(),
  loadSections: vi.fn(),
  loadSuggestions: vi.fn(),
  suggestSection: vi.fn(),
  deleteSuggestion: vi.fn(),
  loadWeek: vi.fn(),
  loadLostReplies: vi.fn(),
  addThread: vi.fn(),
  editThread: vi.fn(),
  addReply: vi.fn(),
  editReply: vi.fn(),
  deleteContent: vi.fn(),
  setHeart: vi.fn(),
  reportContent: vi.fn()
}));

const TIME = '2026-12-28T10:00:00.123456+00:00';
const content = (id: string, mine: boolean) => ({
  id,
  body: `Text of ${id}`,
  created_at: TIME,
  edited_at: null,
  hidden: false,
  hearts: 1,
  hearted: false,
  mine,
  author_id: mine ? 'me' : 'ann',
  username: mine ? 'me' : 'ann',
  display_name: mine ? 'Me' : 'Ann',
  avatar: null
});
const thread = (id: string, changes: Partial<ForumThread> = {}): ForumThread => ({
  ...content(id, false),
  topic: 'weather',
  title: `Title of ${id}`,
  audience: 'everyone',
  place_id: null,
  place_name: null,
  place_region: null,
  place_country: null,
  place_timezone: null,
  place_latitude: null,
  place_longitude: null,
  last_activity_at: TIME,
  replies: 0,
  ...changes
});
const reply = (id: string, changes: Partial<ForumReply> = {}): ForumReply => ({
  ...content(id, false),
  parent_id: null,
  ...changes
});
const section = (slug: string, name: string, threads: number, closed = false): ForumSection => ({
  slug,
  name_en: name,
  name_uk: `${name} (uk)`,
  name_ru: `${name} (ru)`,
  closed,
  threads
});
const SECTIONS = [
  section('weather', 'Weather', 4),
  section('travel', 'Travel', 0),
  section('old', 'Old section', 1, true)
];
const LVIV = {
  place_id: 7,
  place_name: 'Lviv',
  place_latitude: 49.8,
  place_longitude: 24
};

const account = (username: string | null): accountApi.Account => ({
  signedIn: true,
  id: 'me',
  email: 'me@example.com',
  profile: { username, display_name: 'Me', avatar: null, visibility: 'everyone' },
  access: { status: 'active', suspended_until: null }
});
const open = (path = '', queryClient?: QueryClient) =>
  renderWithProviders(<AppRoutes />, { route: `/forum${path}`, queryClient });
/** Wide enough for the column next to the list. */
const stubWide = () =>
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.startsWith('(min-width'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {}
  }));
const title = (name: string) => screen.findByRole('heading', { name });

async function expectAccessible(container: HTMLElement) {
  const { violations } = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } }
  });
  expect(violations.map(violation => violation.id)).toEqual([]);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://project.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'publishable');
  vi.mocked(accountApi.loadAccount).mockResolvedValue(account('me'));
  vi.mocked(presenceApi.loadPresenceFriends).mockResolvedValue([]);
  vi.mocked(presenceApi.watchPresence).mockReturnValue({ update: () => {}, stop: () => {} });
  vi.mocked(peopleApi.loadConnections).mockResolvedValue([
    { id: 'ann', username: 'ann', display_name: 'Ann', relation: 'friend' }
  ]);
  vi.mocked(weatherApi.getCurrentWeather).mockResolvedValue([]);
  vi.mocked(api.loadFeed).mockResolvedValue([thread('one', { ...LVIV, replies: 2 })]);
  vi.mocked(api.loadThread).mockResolvedValue(thread('one', { replies: 1 }));
  vi.mocked(api.loadReplies).mockResolvedValue([reply('r1')]);
  vi.mocked(api.loadSections).mockResolvedValue(SECTIONS);
  vi.mocked(api.loadSuggestions).mockResolvedValue([]);
  vi.mocked(api.loadWeek).mockResolvedValue([{ id: 'hot', title: 'Hot one', replies: 9 }]);
  vi.mocked(api.loadLostReplies).mockResolvedValue([]);
  vi.mocked(api.addThread).mockResolvedValue('one');
  for (const change of [
    api.editThread,
    api.addReply,
    api.editReply,
    api.deleteContent,
    api.setHeart,
    api.reportContent,
    api.suggestSection,
    api.deleteSuggestion
  ])
    vi.mocked(change).mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllEnvs());

describe('forum feed', () => {
  it.each(LANGUAGES)('has no accessibility violations (%s)', async language => {
    useLanguageStore.setState({ language });
    const { container } = open();
    await title('Title of one');
    await expectAccessible(container);
  });

  it('shows own replies out of reach among the own conversations, to delete them', async () => {
    vi.mocked(api.loadLostReplies).mockResolvedValue([reply('lost', content('lost', true))]);
    const { container } = open('?scope=mine');
    expect(await screen.findByText('Text of lost')).toBeVisible();
    await expectAccessible(container);
    await userEvent.click(screen.getByRole('button', { name: 'More, by Me' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Delete' }));
    expect(api.deleteContent).toHaveBeenCalledWith('reply', 'lost');
  });

  it('is a section of the account, unless it is hidden', async () => {
    const { unmount } = open();
    await title('Title of one');
    expect(screen.getAllByRole('link', { name: 'Forum' })[0]).toHaveAttribute('href', '/forum');
    unmount();
    vi.stubEnv('VITE_FORUM_HIDDEN', 'true');
    vi.mocked(api.loadFeed).mockClear();
    open();
    await waitFor(() => expect(document.title).toMatch(/not found/i));
    expect(api.loadFeed).not.toHaveBeenCalled();
  });

  it('names the sections in the language of the page, without closed ones', async () => {
    useLanguageStore.setState({ language: 'uk' });
    open();
    expect(await screen.findByRole('link', { name: /^Travel \(uk\)/ })).toBeVisible();
    expect(screen.queryByRole('link', { name: /Old section/ })).not.toBeInTheDocument();
  });

  it('shows topics with their numbers and, where there is room, the week', async () => {
    stubWide();
    open();
    expect(await screen.findByRole('link', { name: /Hot one/ })).toHaveAttribute(
      'href',
      '/forum/hot'
    );
    await userEvent.click(await screen.findByRole('link', { name: /^Weather\s*4$/ }));
    await waitFor(() => expect(api.loadFeed).toHaveBeenLastCalledWith('all', 'weather', null));
    await userEvent.click(screen.getByRole('link', { name: 'Mine' }));
    await waitFor(() => expect(api.loadFeed).toHaveBeenLastCalledWith('mine', 'weather', null));
    vi.unstubAllGlobals();
  });

  it('has a single page of the most discussed', async () => {
    const page = Array.from({ length: api.THREADS_PER_PAGE }, (_, index) => thread(`t${index}`));
    vi.mocked(api.loadFeed).mockResolvedValue(page);
    open();
    expect(await screen.findByRole('button', { name: 'Show more' })).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Discussed' }));
    await waitFor(() => expect(api.loadFeed).toHaveBeenLastCalledWith('discussed', null, null));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
    );
    expect(document.querySelector('meta[name="robots"]')).not.toBeNull();
  });

  it('says when there is nothing', async () => {
    vi.mocked(api.loadFeed).mockResolvedValue([]);
    open('?scope=friends');
    expect(
      await screen.findByText('Your friends have not started a conversation yet')
    ).toBeVisible();
  });

  it('loads the next page after the last conversation', async () => {
    const page = Array.from({ length: api.THREADS_PER_PAGE }, (_, i) => thread(`t${i}`));
    // A conversation that moved up in between is shown once.
    vi.mocked(api.loadFeed).mockResolvedValueOnce(page);
    vi.mocked(api.loadFeed).mockResolvedValueOnce([thread('t19'), thread('last')]);
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Show more' }));
    await title('Title of last');
    expect(api.loadFeed).toHaveBeenLastCalledWith('all', null, { time: TIME, id: 't19' });
    expect(screen.getAllByRole('heading', { name: 'Title of t19' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('shows a heart at once and takes it back after a failure', async () => {
    let refuse: (error: Error) => void = () => {};
    vi.mocked(api.setHeart).mockReturnValue(
      new Promise((_, reject) => {
        refuse = reject;
      })
    );
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Like, 1 like' }));
    const pressed = await screen.findByRole('button', { name: 'Like, 2 likes' });
    expect(pressed).toHaveAttribute('aria-pressed', 'true');
    expect(api.setHeart).toHaveBeenCalledWith('thread', 'one', true);
    refuse(new peopleApi.PeopleError(429, 'too_many_requests'));
    expect(await screen.findByRole('button', { name: 'Like, 1 like' })).toBeVisible();
  });
});

it('keeps a heart when an older answer of the server arrives late', async () => {
  const { queryClient } = open();
  const button = await screen.findByRole('button', { name: 'Like, 1 like' });
  let answer: (threads: ForumThread[]) => void = () => {};
  vi.mocked(api.loadFeed).mockReturnValueOnce(
    new Promise(resolve => {
      answer = resolve;
    })
  );
  void queryClient.invalidateQueries({ queryKey: ['people', 'forum', 'feed'] });
  vi.mocked(api.loadFeed).mockResolvedValue([thread('one', { hearts: 2, hearted: true })]);
  await userEvent.click(button);
  await act(async () => answer([thread('one')]));
  expect(await screen.findByRole('button', { name: 'Like, 2 likes' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Like, 1 like' })).not.toBeInTheDocument();
});

it('says in the feed who can read a closed conversation', async () => {
  vi.mocked(api.loadFeed).mockResolvedValue([thread('one', { audience: 'friends' })]);
  open();
  expect(await screen.findByText(/^Ann · .* · For friends$/)).toBeVisible();
});

describe('a conversation', () => {
  it('has no accessibility violations', async () => {
    const { container } = open('/one');
    await title('Title of one');
    await screen.findByText('Text of r1');
    await expectAccessible(container);
  });

  it('opens links in a new tab without telling where from', async () => {
    vi.mocked(api.loadThread).mockResolvedValue(thread('one', { body: 'See https://a.com/x.' }));
    open('/one');
    const link = await screen.findByRole('link', { name: /^https:\/\/a\.com\/x/ });
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
    expect(link).toHaveAttribute('rel', expect.stringContaining('nofollow'));
  });

  it('shows two answers under a reply, and the others on request', async () => {
    const below = ['a', 'b', 'c'].map(id => reply(id, { parent_id: 'r1' }));
    vi.mocked(api.loadReplies).mockResolvedValue([reply('r1'), ...below]);
    open('/one');
    await screen.findByText('Text of b');
    expect(screen.queryByText('Text of c')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '1 more reply' }));
    expect(screen.getByText('Text of c')).toBeVisible();
  });

  it.each([
    ['the conversation', 'Your reply', null],
    ['a reply', 'Reply to Ann', 'r1']
  ])('answers %s', async (_, button, parent) => {
    open('/one');
    await screen.findByText('Text of r1');
    await userEvent.click(screen.getByRole('button', { name: button }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByRole('textbox', { name: 'Text' }), 'Hello');
    await userEvent.click(dialog.getByRole('button', { name: 'Send' }));
    expect(api.addReply).toHaveBeenCalledWith('one', parent, 'Hello');
    expect(await screen.findByText('Your reply is published.')).toBeInTheDocument();
  });

  it('keeps the text after a refusal', async () => {
    vi.mocked(api.addReply).mockRejectedValue(new peopleApi.PeopleError(404, 'not_found'));
    open('/one');
    await userEvent.click(await screen.findByRole('button', { name: 'Your reply' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByRole('textbox', { name: 'Text' }), 'Hello');
    await userEvent.click(dialog.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(dialog.getByRole('status')).not.toBeEmptyDOMElement());
    expect(dialog.getByRole('textbox', { name: 'Text' })).toHaveValue('Hello');
  });

  it('keeps the text when the dialog is closed by accident, until it is sent', async () => {
    open('/one');
    const answer = await screen.findByRole('button', { name: 'Your reply' });
    const field = () => screen.getByRole('textbox', { name: 'Text' });
    await userEvent.click(answer);
    await userEvent.type(field(), 'Hello');
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await userEvent.click(answer);
    expect(field()).toHaveValue('Hello');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Your reply is published.');
    await userEvent.click(answer);
    expect(field()).toHaveValue('');
  });

  it('lets the author delete it, after a question', async () => {
    vi.mocked(api.loadThread).mockResolvedValue(thread('one', { ...content('one', true) }));
    open('/one');
    await userEvent.click(await screen.findByRole('button', { name: 'More, by Me' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(api.deleteContent).not.toHaveBeenCalled();
    const dialog = within(screen.getByRole('dialog', { name: 'Delete the conversation?' }));
    await userEvent.click(dialog.getByRole('button', { name: 'Delete' }));
    expect(api.deleteContent).toHaveBeenCalledWith('thread', 'one');
    expect(await screen.findByRole('heading', { level: 1, name: 'Forum' })).toBeVisible();
  });

  it('reports what somebody else wrote', async () => {
    open('/one');
    await screen.findByText('Text of r1');
    const item = within(screen.getByRole('article', { name: 'Reply by Ann' }));
    await userEvent.click(item.getByRole('button', { name: 'More, by Ann' }));
    expect(item.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    await userEvent.click(item.getByRole('button', { name: 'Report' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('radio', { name: /spam/i }));
    await userEvent.click(dialog.getByRole('button', { name: /report/i }));
    await waitFor(() => expect(api.reportContent).toHaveBeenCalledWith('reply', 'r1', 'spam', ''));
  });

  it('says that the report was sent, also when the author is blocked with it', async () => {
    vi.mocked(peopleApi.changeConnection).mockResolvedValue();
    open('/one');
    await title('Title of one');
    await userEvent.click(screen.getAllByRole('button', { name: 'More, by Ann' })[0] as Element);
    await userEvent.click(screen.getByRole('button', { name: 'Report' }));
    vi.mocked(api.loadThread).mockRejectedValue(new peopleApi.PeopleError(404, 'not_found'));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('radio', { name: /spam/i }));
    await userEvent.click(dialog.getByRole('checkbox'));
    await userEvent.click(dialog.getByRole('button', { name: /report/i }));
    await userEvent.click(await dialog.findByRole('button', { name: 'Close' }));
    expect(peopleApi.changeConnection).toHaveBeenCalledWith('block', 'me', 'ann');
    expect(await screen.findByText('This conversation is not available')).toBeVisible();
  });

  it('offers no answer to a hidden reply, nor below it', async () => {
    vi.mocked(api.loadReplies).mockResolvedValue([
      reply('r1', { ...content('r1', true), hidden: true }),
      reply('r2', { parent_id: 'r1' })
    ]);
    open('/one');
    await screen.findByText('Text of r2');
    expect(screen.queryByRole('button', { name: /^Reply to/ })).not.toBeInTheDocument();
  });

  it('offers no change of a reply where it is not possible', async () => {
    vi.mocked(api.loadThread).mockResolvedValue(
      thread('one', { ...content('one', true), hidden: true })
    );
    vi.mocked(api.loadReplies).mockResolvedValue([reply('r1', content('r1', true))]);
    open('/one');
    await screen.findByText('Text of r1');
    const item = within(screen.getByRole('article', { name: 'Reply by Me' }));
    await userEvent.click(item.getByRole('button', { name: 'More, by Me' }));
    expect(item.getByRole('button', { name: 'Delete' })).toBeVisible();
    expect(item.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('cannot be answered while hidden, or without a username', async () => {
    vi.mocked(api.loadThread).mockResolvedValue(
      thread('one', { ...content('one', true), hidden: true })
    );
    const { unmount } = open('/one');
    await screen.findByText('Hidden by a moderator. Only you can see this.');
    expect(screen.queryByRole('button', { name: 'Your reply' })).not.toBeInTheDocument();
    unmount();
    vi.mocked(api.loadThread).mockResolvedValue(thread('one'));
    vi.mocked(accountApi.loadAccount).mockResolvedValue(account(null));
    open('/one');
    expect(await screen.findByText('Choose a username first')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Your reply' })).not.toBeInTheDocument();
  });

  it('says when it is not there', async () => {
    vi.mocked(api.loadThread).mockRejectedValue(new peopleApi.PeopleError(404, 'not_found'));
    open('/one');
    expect(await screen.findByText('This conversation is not available')).toBeVisible();
  });
});

describe('the form', () => {
  it('has no accessibility violations and names what is missing', async () => {
    const { container } = open('/new');
    await userEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Write a title, at least 3 characters')).toBeVisible();
    expect(screen.getByText('Choose a section')).toBeVisible();
    expect(api.addThread).not.toHaveBeenCalled();
    await expectAccessible(container);
  });

  it('publishes for invited friends only', async () => {
    open('/new');
    await userEvent.type(await screen.findByRole('textbox', { name: 'Title' }), 'A trip');
    await userEvent.type(screen.getByRole('textbox', { name: 'Text' }), 'Who is in?');
    await userEvent.click(screen.getByRole('radio', { name: 'Travel' }));
    await userEvent.click(screen.getByRole('radio', { name: 'By invitation' }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('Choose at least one friend')).toBeVisible();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ann' }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await title('Title of one');
    expect(api.addThread).toHaveBeenCalledWith({
      title: 'A trip',
      body: 'Who is in?',
      topic: 'travel',
      audience: 'invited',
      invited: ['ann'],
      place: null
    });
  });

  describe('about news', () => {
    interface NewsOptions {
      id?: number;
      /** With data from an earlier visit. */
      queryClient?: QueryClient;
      /** The server answers only then. */
      until?: Promise<void>;
    }
    const names = (name: string) => ({ en: name, uk: `${name} uk`, ru: `${name} ru` });
    const openNews = (
      section: string,
      url: string | null,
      { id = 7, queryClient, until }: NewsOptions = {}
    ) => {
      mockFetch({
        '/api/news': async () => {
          await until;
          return jsonResponse(
            makeNewsResponse({
              posts: [
                {
                  id: 7,
                  section,
                  time: '2026-12-15T10:00:00Z',
                  titles: names('Strike at airports'),
                  bodies: names('Text'),
                  url
                }
              ]
            })
          );
        }
      });
      return open(`/new?news=${id}`, queryClient);
    };
    afterEach(() => vi.unstubAllGlobals());

    it('starts with the title, the link and the section of the same name', async () => {
      openNews('travel', 'https://example.com/strike');
      const text = await screen.findByRole('textbox', { name: 'Text' });
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Strike at airports');
      expect(text).toHaveValue('\n\nhttps://example.com/strike');
      expect(screen.getByRole('radio', { name: 'Travel' })).toBeChecked();
      await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
      await title('Title of one');
      expect(api.addThread).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Strike at airports', topic: 'travel' })
      );
    });

    it('leaves the choice of a section that the forum does not have', async () => {
      openNews('app', null);
      expect(await screen.findByRole('textbox', { name: 'Title' })).toHaveValue(
        'Strike at airports'
      );
      expect(screen.getByRole('radio', { name: 'Travel' })).not.toBeChecked();
      await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
      expect(await screen.findByText('Choose a section')).toBeVisible();
    });

    it('stays with what is written when the sections or the news fail and load again', async () => {
      vi.mocked(api.loadSections).mockRejectedValue(new peopleApi.PeopleError(400, 'x'));
      mockFetch({ '/api/news': () => jsonResponse({}, 404) });
      const { queryClient } = open('/new?news=7');
      const field = await screen.findByRole('textbox', { name: 'Title' });
      await userEvent.type(field, 'My words');
      const retry = await screen.findByRole('button', { name: /try again/i });
      vi.mocked(api.loadSections).mockResolvedValue(SECTIONS);
      await userEvent.click(retry);
      expect(await screen.findByRole('radio', { name: 'Travel' })).toBeVisible();
      await act(() => queryClient.refetchQueries({ queryKey: ['news'] }));
      expect(field).toBeInTheDocument();
      expect(field).toHaveValue('My words');
    });

    it('waits for the fresh list when the saved one does not have the news', async () => {
      const queryClient = createTestQueryClient();
      queryClient.setQueryData(['news'], makeNewsResponse({ posts: [] }), { updatedAt: 1 });
      let answer = () => {};
      openNews('travel', null, { queryClient, until: new Promise(resolve => (answer = resolve)) });
      await waitFor(() => expect(api.loadSections).toHaveBeenCalled());
      // Long enough for a form that doesn't wait.
      await act(() => new Promise(resolve => setTimeout(resolve, 100)));
      expect(screen.queryByRole('textbox', { name: 'Title' })).not.toBeInTheDocument();
      answer();
      expect(await screen.findByRole('textbox', { name: 'Title' })).toHaveValue(
        'Strike at airports'
      );
    });

    it('is empty when the news is gone', async () => {
      openNews('travel', null, { id: 8 });
      expect(await screen.findByRole('textbox', { name: 'Title' })).toHaveValue('');
    });
  });

  it('lets the friends be loaded again', async () => {
    vi.mocked(peopleApi.loadConnections).mockRejectedValue(new peopleApi.PeopleError(400, 'x'));
    open('/new');
    await userEvent.click(await screen.findByRole('radio', { name: 'By invitation' }));
    const retry = await screen.findByRole('button', { name: /try again/i });
    vi.mocked(peopleApi.loadConnections).mockResolvedValue([
      { id: 'ann', username: 'ann', display_name: 'Ann', relation: 'friend' }
    ]);
    await userEvent.click(retry);
    expect(await screen.findByRole('checkbox', { name: 'Ann' })).toBeVisible();
  });

  it('names the limit of invited friends', async () => {
    vi.mocked(peopleApi.loadConnections).mockResolvedValue(
      Array.from({ length: 51 }, (_, i) => ({
        id: `f${i}`,
        username: `f${i}`,
        display_name: null,
        relation: 'friend' as const
      }))
    );
    open('/new');
    await userEvent.click(await screen.findByRole('radio', { name: 'By invitation' }));
    for (const box of await screen.findAllByRole('checkbox')) fireEvent.click(box);
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'A trip');
    await userEvent.type(screen.getByRole('textbox', { name: 'Text' }), 'Who is in?');
    await userEvent.click(screen.getByRole('radio', { name: 'Travel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('You can invite up to 50 friends')).toBeVisible();
    // The limit is only about invitations.
    await userEvent.click(screen.getByRole('radio', { name: 'Friends' }));
    await userEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await title('Title of one');
    expect(api.addThread).toHaveBeenCalledWith(
      expect.objectContaining({ audience: 'friends', invited: [] })
    );
  });

  it('changes an own conversation and keeps its city', async () => {
    vi.mocked(api.loadThread).mockResolvedValue(
      thread('one', { ...content('one', true), ...LVIV })
    );
    open('/one/edit');
    const field = await screen.findByRole('textbox', { name: 'Title' });
    await userEvent.clear(field);
    await userEvent.type(field, 'New title');
    expect(screen.queryByRole('radio', { name: 'Everyone' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.editThread).toHaveBeenCalledWith(
        'one',
        expect.objectContaining({
          title: 'New title',
          place: expect.objectContaining({ id: 7, name: 'Lviv' }) as unknown
        })
      )
    );
  });

  it('waits for the newest text instead of an older copy', async () => {
    const mine = content('one', true);
    vi.mocked(api.loadThread).mockResolvedValue(thread('one', mine));
    open('/one');
    await userEvent.click(await screen.findByRole('button', { name: 'More, by Me' }));
    // The clock of the tests stands still.
    vi.setSystemTime(Date.now() + 1000);
    let answer: (newest: ForumThread) => void = () => {};
    vi.mocked(api.loadThread).mockReturnValue(new Promise(resolve => (answer = resolve)));
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(await screen.findByRole('heading', { name: 'Edit the conversation' })).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Text' })).not.toBeInTheDocument();
    act(() => answer(thread('one', { ...mine, body: 'Written on the phone' })));
    expect(await screen.findByRole('textbox', { name: 'Text' })).toHaveValue(
      'Written on the phone'
    );
  });

  it('does not open for the words of others', async () => {
    open('/one/edit');
    expect(await screen.findByText('This conversation is not available')).toBeVisible();
  });
});

describe('without an account', () => {
  const GUEST = { author_id: null, username: null, display_name: null };
  beforeEach(() => {
    vi.mocked(accountApi.loadAccount).mockResolvedValue({ signedIn: false, signInFailed: false });
    vi.mocked(api.loadFeed).mockResolvedValue([thread('one', GUEST)]);
    vi.mocked(api.loadThread).mockResolvedValue(thread('one', { ...GUEST, replies: 1 }));
    vi.mocked(api.loadReplies).mockResolvedValue([reply('r1', GUEST)]);
  });

  it.each(LANGUAGES)('shows the list, which search engines may keep (%s)', async language => {
    useLanguageStore.setState({ language });
    const { container } = open();
    await title('Title of one');
    await expectAccessible(container);
    expect(document.querySelector('meta[name="robots"]')).toBeNull();
    expect(screen.queryByRole('link', { name: /^(Mine|Мої|Мои)$/ })).not.toBeInTheDocument();
  });

  it('does not ask for what only an account has', async () => {
    open('?scope=mine');
    await title('Title of one');
    expect(api.loadFeed).toHaveBeenCalledWith('all', null, null);
    expect(api.loadSuggestions).not.toHaveBeenCalled();
    expect(api.loadLostReplies).not.toHaveBeenCalled();
  });

  it('opens the most discussed ones', async () => {
    open('?scope=discussed');
    await title('Title of one');
    expect(api.loadFeed).toHaveBeenCalledWith('discussed', null, null);
  });

  it('shows a conversation without a menu, under its own title', async () => {
    const { container } = open('/one');
    await screen.findByText('Text of r1');
    await waitFor(() => expect(document.title).toBe('Title of one · Skyhood'));
    expect(screen.getAllByText('Skyhood user').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /^More/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Reply/ })).not.toBeInTheDocument();
    await expectAccessible(container);
  });

  it.each([
    ['a heart', 'Like, 1 like'],
    ['a suggestion', 'Suggest a section'],
    ['writing', 'Write']
  ])('offers to sign in for %s', async (_, name) => {
    open();
    await title('Title of one');
    const main = within(screen.getByRole('main'));
    await userEvent.click(main.getByRole('button', { name }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Sign in' }));
    expect(dialog.getByRole('button', { name: 'Continue with Google' })).toBeVisible();
    expect(api.setHeart).not.toHaveBeenCalled();
  });

  it('says when the sign-in failed', async () => {
    vi.mocked(accountApi.loadAccount).mockResolvedValue({ signedIn: false, signInFailed: true });
    open();
    const dialog = within(await screen.findByRole('dialog', { name: 'Sign in' }));
    expect(dialog.getByRole('status')).not.toBeEmptyDOMElement();

    // Once: the next page mustn't ask again.
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(
      within(screen.getByRole('main')).getByRole('link', { name: 'Title of one' })
    );
    await screen.findByRole('heading', { level: 1, name: 'Title of one' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('returns from Google through the account to the same page', async () => {
    renderWithProviders(<AppRoutes />, { route: '/account/forum/new' });
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 1, name: 'New conversation' })).toBeVisible();
  });

  it('starts at the top after a section link in the footer, not after a filter', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    open();
    await title('Title of one');
    scrollTo.mockClear();
    const footer = within(screen.getByRole('contentinfo'));
    await userEvent.click(footer.getByRole('link', { name: 'Travel' }));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(screen.getByRole('main')).toHaveFocus();
    scrollTo.mockRestore();
  });

  it('asks to sign in before the form', async () => {
    open('/new');
    expect(await screen.findByRole('button', { name: 'Continue with Google' })).toBeVisible();
  });
});

describe('what everyone can see', () => {
  const warning = 'Everyone on the internet will see the conversation and the replies.';

  it('is said before publishing', async () => {
    open('/new');
    expect(await screen.findByText(warning)).toBeVisible();
    await userEvent.click(screen.getByRole('radio', { name: 'Friends' }));
    expect(screen.queryByText(warning)).not.toBeInTheDocument();
  });

  it.each([
    ['everyone', 1],
    ['friends', 0]
  ] as const)('is said before a reply (%s)', async (audience, count) => {
    vi.mocked(api.loadThread).mockResolvedValue(thread('one', { audience }));
    open('/one');
    await userEvent.click(await screen.findByRole('button', { name: 'Your reply' }));
    expect(screen.queryAllByText('Everyone on the internet will see the reply.')).toHaveLength(
      count
    );
  });

  it('is the only one whose title goes into the history', async () => {
    vi.mocked(api.loadThread).mockResolvedValue(thread('one', { audience: 'friends' }));
    open('/one');
    await title('Title of one');
    expect(document.title).not.toContain('Title of one');
    expect(document.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });
});

describe('suggesting a section', () => {
  const suggestion = (id: number, changes: Partial<Suggestion>): Suggestion => ({
    id,
    name: `Name ${id}`,
    description: `About ${id}`,
    status: 'waiting',
    answer: null,
    section: null,
    ...changes
  });

  it('needs a name and a few words, and keeps them after a refusal', async () => {
    vi.mocked(api.suggestSection).mockRejectedValueOnce(
      new peopleApi.PeopleError(409, 'suggestion_waiting')
    );
    const { container } = open();
    await userEvent.click(await screen.findByRole('button', { name: 'Suggest a section' }));
    const dialog = within(screen.getByRole('dialog'));
    const send = dialog.getByRole('button', { name: 'Send' });
    await userEvent.click(send);
    expect(dialog.getByText('From 2 to 40 characters')).toBeVisible();
    expect(dialog.getByText('Write a few words')).toBeVisible();
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'Parties');
    await userEvent.type(dialog.getByRole('textbox', { name: 'What is it about?' }), 'Where to go');
    await userEvent.click(send);
    expect(
      await dialog.findByText('Your last suggestion is still being reviewed.')
    ).toBeInTheDocument();
    await userEvent.click(send);
    expect(await dialog.findByText(/The suggestion is sent/)).toBeVisible();
    expect(api.suggestSection).toHaveBeenLastCalledWith('Parties', 'Where to go');
    await expectAccessible(container);
  });

  it('does not publish the conversation around it', async () => {
    open('/new');
    await userEvent.click(await screen.findByRole('button', { name: 'Suggest a section' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Send' }));
    expect(screen.queryByText('Write something')).not.toBeInTheDocument();
  });

  it('shows the answers among the own conversations', async () => {
    vi.mocked(api.loadSuggestions).mockResolvedValue([
      suggestion(1, {}),
      suggestion(2, { status: 'declined', answer: 'Write in Travel' }),
      suggestion(3, { status: 'opened', section: 'parties' })
    ]);
    const { container } = open('?scope=mine');
    expect(await screen.findByText('In review')).toBeVisible();
    expect(screen.getByText('Write in Travel')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Name 3' })).toHaveAttribute(
      'href',
      '/forum?topic=parties'
    );
    await expectAccessible(container);
    await userEvent.click(screen.getByRole('button', { name: 'Take back: Name 1' }));
    expect(api.deleteSuggestion).toHaveBeenCalledWith(1);
  });
});
