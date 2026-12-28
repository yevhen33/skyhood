import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REFRESH_INTERVAL_MS, startAutoRefresh } from './autoRefresh';

class FakePage extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';

  show(state: DocumentVisibilityState): void {
    this.visibilityState = state;
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

describe('startAutoRefresh', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('refreshes every minute while the tab is visible', () => {
    const refresh = vi.fn();
    const stop = startAutoRefresh(new FakePage(), refresh);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS * 2);
    expect(refresh).toHaveBeenCalledTimes(2);
    stop();
  });

  it('rests while the tab is hidden and refreshes as soon as it is back', () => {
    const refresh = vi.fn();
    const page = new FakePage();
    const stop = startAutoRefresh(page, refresh);
    page.show('hidden');
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS * 3);
    expect(refresh).not.toHaveBeenCalled();
    page.show('visible');
    expect(refresh).toHaveBeenCalledTimes(1);
    stop();
  });

  it('stops', () => {
    const refresh = vi.fn();
    const page = new FakePage();
    startAutoRefresh(page, refresh)();
    page.show('visible');
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
    expect(refresh).not.toHaveBeenCalled();
  });
});
