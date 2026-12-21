import { act, render, screen } from '@testing-library/react';
import { onlineManager } from '@tanstack/react-query';
import { OfflineNotice } from './OfflineNotice';

describe('OfflineNotice', () => {
  it('fills its live region while offline and empties it when the connection returns', () => {
    render(<OfflineNotice />);
    // Not hidden: screen readers announce only a region that was already in the tree.
    const banner = screen.getByRole('status');
    expect(banner).toBeEmptyDOMElement();

    act(() => onlineManager.setOnline(false));
    expect(banner).toHaveTextContent(/you're offline/i);

    act(() => onlineManager.setOnline(true));
    expect(banner).toBeEmptyDOMElement();
  });

  it('follows the browser online/offline events', () => {
    render(<OfflineNotice />);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('status')).toHaveTextContent(/you're offline/i);
  });
});
