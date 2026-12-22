import { create } from 'zustand';
import { detectBrowserKind } from '../lib/browserKind';

/** Chromium only, and not in TypeScript's DOM types. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

/** `prompt`: the browser installs by itself. `steps`: on iPhone and iPad people do it by hand. */
type InstallWay = 'prompt' | 'steps';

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

/**
 * Browsers inside other iPhone apps (Instagram, say) can't add to the home screen. They leave out the
 * names that real browsers have.
 */
function canAddToHomeScreen(): boolean {
  const { userAgent } = navigator;
  return (
    detectBrowserKind().startsWith('ios') &&
    userAgent.includes('Safari/') &&
    /Version\/|CriOS|FxiOS|EdgiOS/.test(userAgent)
  );
}

/** Undefined: already installed, or this browser can't. */
export function useInstallWay(): InstallWay | undefined {
  const { promptEvent, isInstalled } = useInstallStore();
  if (isInstalled) return undefined;
  if (promptEvent) return 'prompt';
  return canAddToHomeScreen() ? 'steps' : undefined;
}

/** Opens the browser's own dialog. Each offer of the browser works once. */
export async function promptInstall(): Promise<void> {
  const { promptEvent } = useInstallStore.getState();
  useInstallStore.setState({ promptEvent: null });
  await promptEvent?.prompt();
}

export const INSTALL_STORAGE_KEY = 'skyhood:install';
const OFFERED = 'offered';

/**
 * Whether to suggest the installation now: once ever, and not on the day of the first visit. Until
 * then the browser keeps that day.
 */
export function shouldOfferInstall(now = new Date()): boolean {
  const today = now.toDateString();
  try {
    const stored = localStorage.getItem(INSTALL_STORAGE_KEY);
    if (stored === null) localStorage.setItem(INSTALL_STORAGE_KEY, today);
    return stored !== null && stored !== OFFERED && stored !== today;
  } catch {
    // Storage is blocked: we couldn't remember that it was shown, so it isn't.
    return false;
  }
}

export function rememberInstallOffered(): void {
  try {
    localStorage.setItem(INSTALL_STORAGE_KEY, OFFERED);
  } catch {
    // Can't happen after shouldOfferInstall() has read it, except for a full storage.
  }
}
