import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as chatApi from '../../api/chat';
import * as peopleApi from '../../api/people';
import * as presenceApi from '../../api/presence';
import { BACKGROUND_GRACE_MS } from '../../hooks/usePresence';
import { useChatStore } from '../../store/chatStore';
import { renderWithProviders } from '../../test/utils';
import ChatInbox from './ChatInbox';

vi.mock('../../api/chat', { spy: true });
vi.mock('../../api/people', { spy: true });
vi.mock('../../api/presence', { spy: true });
vi.mock('../../api/iceServers', async importOriginal => ({
  ...(await importOriginal<object>()),
  loadIceServers: () => Promise.resolve()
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

afterEach(() => vi.restoreAllMocks());

it('is ready only once it listens, and no longer after signing out', () => {
  const { unmount } = renderWithProviders(<ChatInbox />);
  expect(useChatStore.getState().isReady).toBe(false);
  act(() => signIn('me'));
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
