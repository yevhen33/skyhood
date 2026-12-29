import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsMenu } from '../components/SettingsMenu/SettingsMenu';
import { renderWithProviders } from '../test/utils';
import { initInstall, useInstallStore, type InstallPromptEvent } from './install';
import { INSTALL_STORAGE_KEY, shouldOfferInstall } from './installWay';
import InstallOffer from './InstallOffer';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1';
const TITLE = 'Install Skyhood';

function stubIphone(userAgent = IPHONE) {
  vi.stubGlobal('navigator', { ...navigator, userAgent, maxTouchPoints: 5 });
}

function browserOffers() {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as InstallPromptEvent;
  event.prompt = vi.fn().mockResolvedValue(undefined);
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
}

beforeAll(initInstall);
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  useInstallStore.setState({ promptEvent: null, isInstalled: false });
});
afterEach(() => vi.unstubAllGlobals());

const cameBack = () => localStorage.setItem(INSTALL_STORAGE_KEY, new Date(0).toDateString());
const wait = () => act(() => vi.advanceTimersByTime(5000));

describe('shouldOfferInstall', () => {
  it('waits for a visit on another day', () => {
    expect(shouldOfferInstall(new Date('2026-12-22T10:00:00'))).toBe(false);
    expect(shouldOfferInstall(new Date('2026-12-22T20:00:00'))).toBe(false);
    expect(shouldOfferInstall(new Date('2026-12-23T10:00:00'))).toBe(true);
  });

  it('never offers when the storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(shouldOfferInstall()).toBe(false);
  });
});

describe('InstallOffer', () => {
  it('opens the dialog of the browser, once ever', async () => {
    cameBack();
    const { unmount } = renderWithProviders(<InstallOffer />);
    const event = browserOffers();
    expect(event.defaultPrevented).toBe(true);
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    wait();
    expect(screen.getByText(TITLE)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Install' }));
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();

    unmount();
    renderWithProviders(<InstallOffer />);
    browserOffers();
    wait();
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });

  it('shows the steps on iPhone', async () => {
    cameBack();
    stubIphone();
    renderWithProviders(<InstallOffer />);
    wait();
    await userEvent.click(screen.getByRole('button', { name: 'Install' }));
    expect(screen.getByRole('dialog', { name: TITLE })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('says nothing inside another iPhone app', () => {
    cameBack();
    stubIphone(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 390.0'
    );
    renderWithProviders(<InstallOffer />);
    wait();
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });

  it('is not repeated by a second tab', () => {
    cameBack();
    renderWithProviders(<InstallOffer />);
    browserOffers();
    localStorage.setItem(INSTALL_STORAGE_KEY, 'offered');
    wait();
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });

  it('can be closed', async () => {
    cameBack();
    renderWithProviders(<InstallOffer />);
    browserOffers();
    wait();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });

  it('says nothing on the first visit, in other browsers and in the installed app', () => {
    const { unmount } = renderWithProviders(<InstallOffer />);
    browserOffers();
    wait();
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    unmount();

    cameBack();
    useInstallStore.setState({ promptEvent: null });
    renderWithProviders(<InstallOffer />);
    wait();
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    browserOffers();
    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    wait();
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
    // Not shown, so a later visit may still offer it.
    expect(localStorage.getItem(INSTALL_STORAGE_KEY)).not.toBe('offered');
  });
});

describe('the install item in the settings', () => {
  const openSettings = async () => {
    renderWithProviders(<SettingsMenu />);
    await userEvent.click(screen.getByRole('button', { name: /settings/i }));
    await screen.findByRole('radio', { name: '°C' });
  };
  const item = () => screen.queryByRole('button', { name: 'Install the app' });

  it('is there only while the browser can install', async () => {
    await openSettings();
    expect(item()).not.toBeInTheDocument();
    const event = browserOffers();
    await userEvent.click(await screen.findByRole('button', { name: 'Install the app' }));
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(item()).not.toBeInTheDocument();
  });

  it('opens the steps in place on iPhone', async () => {
    stubIphone();
    await openSettings();
    expect(item()).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(item() as HTMLElement);
    expect(item()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Choose Add to Home Screen')).toBeVisible();
  });
});
