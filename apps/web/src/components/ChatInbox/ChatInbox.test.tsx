import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as chatApi from '../../api/chat';
import * as peopleApi from '../../api/people';
import * as presenceApi from '../../api/presence';
import { BACKGROUND_GRACE_MS } from '../../hooks/usePresence';
import { useChatPrefsStore } from '../../store/chatPrefsStore';
import { useChatStore } from '../../store/chatStore';
import { renderWithProviders } from '../../test/utils';
import ChatInbox from './ChatInbox';

const relay = vi.hoisted(() => ({ isKnown: false }));
vi.mock('../../api/chat', { spy: true });
vi.mock('../../api/people', { spy: true });
vi.mock('../../api/presence', { spy: true });
vi.mock('../../api/iceServers', async importOriginal => ({
  ...(await importOriginal<object>()),
  loadIceServers: () => Promise.resolve(),
  hasRelay: () => relay.isKnown
}));

let signIn: (me: string | null) => void;
let handlers: chatApi.ChatInboxHandlers;
const stop = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  useChatStore.getState().reset();
  useChatStore.setState({ me: null, isReady: false });
  vi.mocked(presenceApi.watchSignedInUser).mockImplementation(onChange => {
    signIn = onChange;
    return () => {};
  });
  vi.mocked(chatApi.watchChatInbox).mockImplementation((_me, given) => {
    handlers = given;
    return stop;
  });
  vi.mocked(chatApi.respondChat).mockResolvedValue('sent');
  vi.mocked(peopleApi.loadConnections).mockResolvedValue([]);
});

function setVisibility(state: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => {
  relay.isKnown = false;
  useChatPrefsStore.setState({ relayOnly: false });
  vi.restoreAllMocks();
});

it('is ready only once it listens, and no longer after signing out', () => {
  const { unmount } = renderWithProviders(<ChatInbox />);
  expect(useChatStore.getState().isReady).toBe(false);
  act(() => signIn('me'));
  expect(useChatStore.getState().isReady).toBe(false);
  act(() => handlers.onListening(true));
  expect(useChatStore.getState().isReady).toBe(true);
  act(() => signIn(null));
  expect(useChatStore.getState().isReady).toBe(false);
  expect(stop).toHaveBeenCalledTimes(1);
  unmount();
});

it('leaves the inbox in a forgotten tab, but not in the middle of a chat', () => {
  vi.useFakeTimers();
  try {
    renderWithProviders(<ChatInbox />);
    act(() => signIn('me'));
    act(() => useChatStore.setState({ outgoing: { to: 'ann', status: 'pending' } }));
    act(() => setVisibility('hidden'));
    act(() => vi.advanceTimersByTime(BACKGROUND_GRACE_MS / 3));
    expect(stop).not.toHaveBeenCalled();
    act(() => useChatStore.setState({ outgoing: null }));
    act(() => vi.advanceTimersByTime(BACKGROUND_GRACE_MS));
    expect(stop).toHaveBeenCalledTimes(1);
    act(() => setVisibility('visible'));
    expect(chatApi.watchChatInbox).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});

it('takes the ask away when another tab has answered it', async () => {
  renderWithProviders(<ChatInbox />);
  act(() => signIn('me'));
  act(() => handlers.onRequest('ann'));
  expect(screen.getByRole('button', { name: 'Accept' })).toBeVisible();
  const otherTab = new BroadcastChannel('skyhood:chat:me');
  otherTab.postMessage('ann');
  await vi.waitFor(() => expect(useChatStore.getState().incoming).toBeNull());
  otherTab.close();
  expect(chatApi.respondChat).not.toHaveBeenCalled();
});

it('says that the friend can learn the address, and tells the other tabs the answer', async () => {
  renderWithProviders(<ChatInbox />);
  act(() => signIn('me'));
  act(() => handlers.onRequest('ann'));
  expect(screen.getByText(/can learn your IP address/)).toBeVisible();
  const otherTab = new BroadcastChannel('skyhood:chat:me');
  const heard = vi.fn();
  otherTab.onmessage = ({ data }: MessageEvent<unknown>) => heard(data);
  await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
  await vi.waitFor(() => expect(heard).toHaveBeenCalledWith('ann'));
  otherTab.close();
});

it('keeps the switch for hiding the address after it was turned off by mistake', async () => {
  useChatPrefsStore.setState({ relayOnly: true });
  renderWithProviders(<ChatInbox />);
  act(() => signIn('me'));
  act(() => handlers.onRequest('ann'));
  await userEvent.click(screen.getByRole('switch'));
  expect(useChatPrefsStore.getState().relayOnly).toBe(false);
  expect(screen.getByRole('switch')).toBeVisible();
});

it('offers to hide the address once a relay is known', async () => {
  renderWithProviders(<ChatInbox />);
  act(() => signIn('me'));
  relay.isKnown = true;
  act(() => handlers.onRequest('ann'));
  expect(await screen.findByRole('switch')).toBeVisible();
});

it('reports messages as seen once a lost connection is back', () => {
  renderWithProviders(<ChatInbox />);
  act(() => signIn('me'));
  const reportSeen = vi.fn();
  const original = useChatStore.getState().reportSeen;
  act(() => useChatStore.setState({ reportSeen, connectedWith: 'ann', status: 'reconnecting' }));
  expect(reportSeen).not.toHaveBeenCalled();
  act(() => useChatStore.setState({ status: 'connected' }));
  expect(reportSeen).toHaveBeenCalledTimes(1);
  act(() => useChatStore.setState({ reportSeen: original }));
});

function renderWithPage(): void {
  renderWithProviders(
    <>
      <main id="main" tabIndex={-1} />
      <ChatInbox />
    </>
  );
  act(() => signIn('me'));
}

it('says once that a chat has ended, and gives the focus to the page', () => {
  renderWithPage();
  const text = 'The connection ended.';
  act(() => useChatStore.setState({ connectedWith: 'ann', status: 'connected' }));
  expect(screen.queryByText(text)).not.toBeInTheDocument();
  act(() => useChatStore.getState().closeConnected());
  expect(screen.getByText(text)).toBeInTheDocument();
  expect(screen.getByRole('main')).toHaveFocus();
  // Not again after an ask that has nothing to do with it.
  act(() => useChatStore.setState({ outgoing: { to: 'bob', status: 'declined' } }));
  act(() => useChatStore.getState().clearOutgoing());
  expect(screen.queryByText(text)).not.toBeInTheDocument();
});

it.each([
  ['moves the focus to the page when it was on the bubble', 'bubble'],
  ['moves the focus to the page when the window was still closing', 'window'],
  ['leaves the reading position alone when it was elsewhere', 'elsewhere']
])('ending a minimized chat %s', async (_name, place) => {
  renderWithPage();
  act(() => useChatStore.setState({ connectedWith: 'ann', status: 'connected' }));
  act(() => useChatStore.getState().minimize());
  const bubble = screen.getByRole('button', { name: /^Open the chat/, hidden: true });
  if (place === 'window') {
    // jsdom has no transitions, so the real window is gone at once: this one stands in for it.
    const closing = document.createElement('dialog');
    closing.open = true;
    closing.tabIndex = -1;
    document.body.append(closing);
    closing.focus();
    onTestFinished(() => closing.remove());
  } else act(() => (place === 'bubble' ? bubble.focus() : bubble.blur()));
  act(() => useChatStore.getState().closeConnected());
  await Promise.resolve();
  expect(document.activeElement).toBe(
    place === 'elsewhere' ? document.body : screen.getByRole('main')
  );
});
