import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, vi } from 'vitest';
import { loadMessages, loadPageMessages } from '../i18n';
import { LANGUAGES } from '../i18n/languages';
import { onlineManager } from '@tanstack/react-query';
import { resetPageTitleState } from '../hooks/usePageMeta';
import { useRouteAnnouncerStore } from '../store/routeAnnouncerStore';
import { useUnitsStore } from '../store/unitsStore';
import { usePlacesStore } from '../store/placesStore';
import { useLanguageStore } from '../store/languageStore';
import { METRIC_UNITS } from '../api/openMeteo';
import { FIXTURE_NOW } from './fixtures';

// Lazy parts of a page take longer than the default second to load on a busy computer.
configure({ asyncUtilTimeout: 8000 });

// Production loads non-English dictionaries on demand; tests switch languages synchronously.
beforeAll(() =>
  Promise.all(LANGUAGES.flatMap(language => [loadMessages(language), loadPageMessages(language)]))
);

// jsdom reports en-US, which would default to imperial units; tests assume metric unless they opt in.
// Only Date is faked: timers stay real, so waitFor, debounce and React Query behave as usual.
// Tests can still install their own clock.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: FIXTURE_NOW });
  useUnitsStore.setState(METRIC_UNITS);
  usePlacesStore.setState({ favorites: [], recents: [], lastRemoved: null, refused: null });
  useLanguageStore.setState({ language: 'en' });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  localStorage.clear();
  resetPageTitleState();
  useRouteAnnouncerStore.setState({ message: '' });
  document.title = '';
  onlineManager.setOnline(true);
});

// jsdom doesn't implement matchMedia.
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false
    })
  });
}

// Nor IntersectionObserver: nothing ever scrolls into view, unless a test installs its own.
window.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
} as unknown as typeof IntersectionObserver;

// jsdom has <dialog> but not its methods. Focus and Escape need a real browser.
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

// jsdom doesn't implement scrolling: Layout scrolls a new page to the top, and Disclosure
// scrolls to the section named in the URL hash.
window.scrollTo = vi.fn();
Element.prototype.scrollIntoView = vi.fn();
