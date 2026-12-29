import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useChatPrefsStore } from '../../store/chatPrefsStore';
import { renderWithProviders } from '../../test/utils';
import { ChatConnection } from './ChatConnection';

afterEach(() => useChatPrefsStore.setState({ relayOnly: false }));

it.each([
  ['connecting', 'Cancel'],
  ['failed', 'Close'],
  ['closed', 'Close'],
  ['unverified', 'Close']
] as const)('can always be left (%s)', async (status, name) => {
  const onClose = vi.fn();
  renderWithProviders(<ChatConnection status={status} onClose={onClose} />);
  await userEvent.click(screen.getByRole('button', { name }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(screen.queryByRole('switch')).not.toBeInTheDocument();
});

it('lets a person without a relay turn off hiding their address', async () => {
  useChatPrefsStore.setState({ relayOnly: true });
  renderWithProviders(<ChatConnection status="failed" onClose={vi.fn()} />);
  expect(screen.getByRole('status')).toHaveTextContent(/needs a relay/);
  await userEvent.click(screen.getByRole('switch'));
  expect(useChatPrefsStore.getState().relayOnly).toBe(false);
  // A slip can be undone.
  await userEvent.click(screen.getByRole('switch'));
  expect(useChatPrefsStore.getState().relayOnly).toBe(true);
});
