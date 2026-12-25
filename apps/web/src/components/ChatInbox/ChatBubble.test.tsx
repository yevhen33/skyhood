import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/utils';
import { useChatStore } from '../../store/chatStore';
import { ChatBubble } from './ChatBubble';

beforeEach(() => {
  useChatStore.getState().reset();
});

it('opens the chat when the bubble is clicked', async () => {
  useChatStore.setState({ connectedWith: 'f1', minimized: true });
  renderWithProviders(<ChatBubble friendName="Ann" />);
  await userEvent.click(screen.getByRole('button', { name: 'Open the chat with Ann' }));
  expect(useChatStore.getState().minimized).toBe(false);
});

it('previews a message that arrives while minimized', async () => {
  useChatStore.setState({ connectedWith: 'f1', minimized: true, messages: [] });
  renderWithProviders(<ChatBubble friendName="Ann" />);
  act(() => {
    useChatStore.setState({
      messages: [{ id: 1, mine: false, at: Date.now(), text: 'ping' }]
    });
  });
  expect(await screen.findByText('ping')).toBeInTheDocument();
});
