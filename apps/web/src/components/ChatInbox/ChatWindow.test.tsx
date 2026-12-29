import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/utils';
import { useChatStore } from '../../store/chatStore';
import { ChatActions } from './ChatActions';
import { ChatWindow } from './ChatWindow';

function fakeChannel() {
  return {
    sendText: vi.fn(),
    sendTyping: vi.fn(),
    sendSeen: vi.fn(),
    sendPhoto: vi.fn(() => Promise.resolve(true)),
    end: vi.fn(),
    close: vi.fn()
  };
}

beforeEach(() => {
  useChatStore.getState().reset();
});

const props = {
  friendName: 'Ann',
  reconnecting: false
};

it('shows the conversation and sends a new line', async () => {
  const channel = fakeChannel();
  useChatStore.getState().attachChannel(channel);
  useChatStore.setState({
    connectedWith: 'f1',
    status: 'connected',
    messages: [{ id: 1, mine: false, at: Date.now(), text: 'hi there' }]
  });
  renderWithProviders(<ChatWindow {...props} />);

  expect(screen.getByText('hi there')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Write a message'), 'hello');
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));

  expect(channel.sendText).toHaveBeenCalledWith('hello');
  expect(screen.getByText('hello')).toBeInTheDocument();
});

it('renders a received photo and offers the attach button', () => {
  useChatStore.setState({
    connectedWith: 'f1',
    status: 'connected',
    messages: [{ id: 1, mine: false, at: Date.now(), photoUrl: 'blob:photo' }]
  });
  renderWithProviders(<ChatWindow {...props} />);
  expect(screen.getByRole('img', { name: 'Photo' })).toHaveAttribute('src', 'blob:photo');
  expect(screen.getByRole('button', { name: 'Send a photo' })).toBeInTheDocument();
});

it('marks only the own messages the friend has seen', () => {
  useChatStore.setState({
    connectedWith: 'f1',
    status: 'connected',
    seenUpTo: 2,
    messages: [
      { id: 1, mine: false, at: Date.now(), text: 'hi' },
      { id: 2, mine: true, at: Date.now(), text: 'yo' },
      { id: 3, mine: true, at: Date.now(), text: 'still there?' }
    ]
  });
  renderWithProviders(<ChatWindow {...props} />);
  const [friends, seen, unseen] = screen.getAllByRole('listitem');
  expect(within(seen as HTMLElement).getByRole('img', { name: 'Seen' })).toBeInTheDocument();
  for (const item of [friends, unseen])
    expect(within(item as HTMLElement).queryByRole('img')).not.toBeInTheDocument();
});

it('shows a typing hint from the friend', () => {
  useChatStore.setState({ connectedWith: 'f1', status: 'connected', peerTyping: true });
  renderWithProviders(<ChatWindow {...props} />);
  expect(screen.getByText('Ann is typing…')).toBeInTheDocument();
});

it('shows an empty-state hint before anyone writes', () => {
  renderWithProviders(<ChatWindow {...props} />);
  expect(screen.getByText('Say hello. Messages are not saved anywhere.')).toBeInTheDocument();
});

it('shows the safety code and pauses sending while reconnecting', async () => {
  renderWithProviders(
    <ChatWindow
      {...props}
      actions={<ChatActions safetyCode={[21, 36, 47, 47]} onEnd={vi.fn()} />}
      reconnecting
    />
  );
  await userEvent.click(screen.getByRole('button', { name: 'Safety code' }));
  const pictures = screen.getAllByRole('listitem').map(item => item.textContent);
  expect(pictures).toEqual(expect.arrayContaining(['🦀crab', '🍋lemon', '🚲bicycle', '🚲bicycle']));
  // Only for screen readers: on the screen the pictures are enough.
  expect(screen.getByText('crab')).toHaveClass('sr-only');
  expect(screen.getByText('Connection lost. Trying to reconnect…')).toBeInTheDocument();
  expect(screen.getByLabelText('Write a message')).toBeDisabled();
});

it('ends the chat, and leaves reporting and blocking to the friends page', async () => {
  const onEnd = vi.fn();
  renderWithProviders(
    <ChatWindow {...props} actions={<ChatActions safetyCode={null} onEnd={onEnd} />} />
  );
  expect(screen.queryByRole('button', { name: /Report|Block|More/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'End' }));
  expect(onEnd).toHaveBeenCalledOnce();
});

it('repeats a name too long for the header with the safety code', async () => {
  const name = 'Oleksandra-Konstantynopolska Verkhnodniprovska';
  renderWithProviders(<ChatActions safetyCode={[0, 1, 2, 3]} friendName={name} onEnd={vi.fn()} />);
  await userEvent.click(screen.getByRole('button', { name: 'Safety code' }));
  expect(screen.getByText(name)).toBeInTheDocument();
});

it('tells a screen reader who wrote what, and reads out only what the friend writes', () => {
  const at = Date.now();
  useChatStore.setState({
    connectedWith: 'f1',
    status: 'connected',
    messages: [{ id: 1, mine: false, at, text: 'hi' }]
  });
  const { container } = renderWithProviders(<ChatWindow {...props} />);
  act(() =>
    useChatStore.setState(({ messages }) => ({
      messages: [...messages, { id: 2, mine: true, at, text: 'hello' }]
    }))
  );
  const [theirs, own] = screen.getAllByRole('listitem');
  expect(theirs).toHaveTextContent(/^Ann: hi/);
  expect(own).toHaveTextContent(/^You: hello/);
  expect(container.querySelector('[aria-live]')).toHaveTextContent(/^Ann: hi$/);
});
