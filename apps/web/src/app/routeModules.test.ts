import * as i18n from '../i18n';
import * as monitoring from '../lib/monitoring';
import { useLanguageStore } from '../store/languageStore';
import { prefetchLikelyRoutes, prefetchRoute, routeModules } from './routeModules';

describe('route prefetching', () => {
  it('loads the chunk of a nav link and ignores paths without one', async () => {
    const about = vi.spyOn(routeModules, 'about');
    prefetchRoute('/about');
    prefetchRoute('/');
    prefetchRoute('/unknown');
    expect(about).toHaveBeenCalledTimes(1);
    await about.mock.results[0]?.value;
  });

  it('prefetches Search and City once the first screen had time to load and the browser is idle', () => {
    vi.useFakeTimers();
    const search = vi.spyOn(routeModules, 'search');
    const city = vi.spyOn(routeModules, 'city');
    let idleCallback: IdleRequestCallback | undefined;
    vi.stubGlobal('requestIdleCallback', (callback: IdleRequestCallback) => {
      idleCallback = callback;
      return 1;
    });

    prefetchLikelyRoutes();
    expect(idleCallback).toBeUndefined();
    vi.runAllTimers();
    expect(search).not.toHaveBeenCalled();

    idleCallback?.({ didTimeout: false, timeRemaining: () => 50 });
    expect(search).toHaveBeenCalled();
    expect(city).toHaveBeenCalled();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('prefetches nothing after it was cancelled, before or during the wait for an idle browser', () => {
    vi.useFakeTimers();
    const search = vi.spyOn(routeModules, 'search');
    const requestIdle = vi.fn(() => 7);
    const cancelIdle = vi.fn();
    vi.stubGlobal('requestIdleCallback', requestIdle);
    vi.stubGlobal('cancelIdleCallback', cancelIdle);

    prefetchLikelyRoutes()();
    vi.runAllTimers();
    expect(requestIdle).not.toHaveBeenCalled();

    const cancel = prefetchLikelyRoutes();
    vi.runAllTimers();
    cancel();
    expect(cancelIdle).toHaveBeenCalledWith(7);
    expect(search).not.toHaveBeenCalled();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('only warns when a prefetch fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(routeModules, 'about').mockRejectedValue(new Error('chunk 404'));
    prefetchRoute('/about');
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
  });
});

describe('texts of secondary pages', () => {
  it('load together with the page, in the selected language', async () => {
    useLanguageStore.setState({ language: 'ru' });
    const load = vi.spyOn(i18n, 'loadPageMessages');
    await routeModules.about();
    expect(load).toHaveBeenCalledWith('ru');
  });

  it('do not block the page when they fail to load', async () => {
    const report = vi.spyOn(monitoring, 'reportError').mockImplementation(() => {});
    vi.spyOn(i18n, 'loadPageMessages').mockRejectedValue(new Error('chunk 404'));
    await expect(routeModules.privacy()).resolves.toHaveProperty('default');
    expect(report).toHaveBeenCalled();
  });
});
