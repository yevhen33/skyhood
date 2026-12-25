import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/utils';
import { useChatStore } from '../../store/chatStore';
import { ChatWindow } from './ChatWindow';

function fakeChannel() {
  return { sendText: vi.fn(), sendTyping: vi.fn(), end: vi.fn(), close: vi.fn() };
}

beforeEach(() => {
  useChatStore.getState().reset();
});

it('shows the conversation and sends a new line', async () => {
  const channel = fakeChannel();
  useChatStore.getState().attachChannel(channel);
  useChatStore.setState({
    connectedWith: 'f1',
    status: 'connected',
    messages: [{ id: 1, mine: false, text: 'hi there' }]
  });
  renderWithProviders(<ChatWindow friendName="Ann" />);

  expect(screen.getByText('hi there')).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText('Write a message'), 'hello');
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));

  expect(channel.sendText).toHaveBeenCalledWith('hello');
  expect(screen.getByText('hello')).toBeInTheDocument();
});

it('shows a typing hint from the friend', () => {
  useChatStore.setState({ connectedWith: 'f1', status: 'connected', peerTyping: true });
  renderWithProviders(<ChatWindow friendName="Ann" />);
  expect(screen.getByText('Ann is typing…')).toBeInTheDocument();
});

it('shows an empty-state hint before anyone writes', () => {
  renderWithProviders(<ChatWindow friendName="Ann" />);
  expect(screen.getByText('Say hello. Messages are not saved anywhere.')).toBeInTheDocument();
});
