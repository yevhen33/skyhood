import { create } from 'zustand';

/** Chromium only, and not in TypeScript's DOM types. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

interface InstallState {
  promptEvent: InstallPromptEvent | null;
  isInstalled: boolean;
}

export const useInstallStore = create<InstallState>()(() => ({
  promptEvent: null,
  isInstalled: false
}));

function isStandalone(): boolean {
  // Safari on iPhone tells it only this way.
  const isIosApp = 'standalone' in navigator && navigator.standalone === true;
  return isIosApp || window.matchMedia('(display-mode: standalone)').matches;
}

/** Runs before the first render: the browser may offer the installation only once per page. */
export function initInstall(): void {
  useInstallStore.setState({ isInstalled: isStandalone() });
  window.addEventListener('beforeinstallprompt', event => {
    // Our own suggestion comes instead of the browser's bar.
    event.preventDefault();
    useInstallStore.setState({ promptEvent: event as InstallPromptEvent });
  });
  window.addEventListener('appinstalled', () =>
    useInstallStore.setState({ promptEvent: null, isInstalled: true })
  );
}
