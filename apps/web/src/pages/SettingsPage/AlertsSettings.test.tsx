import axe from 'axe-core';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { focusManager, onlineManager } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import * as api from '../../api/alerts';
import { LANGUAGES } from '../../i18n/languages';
import { hiddenAlertCities, saveHiddenAlertCities } from '../../lib/hiddenAlertCities';
import * as push from '../../lib/push';
import { useLanguageStore } from '../../store/languageStore';
import { usePlacesStore } from '../../store/placesStore';
import { useUnitsStore } from '../../store/unitsStore';
import { renderWithProviders } from '../../test/utils';
import { AlertsSettings } from './AlertsSettings';

vi.mock('../../api/alerts', async importOriginal => ({
  ...(await importOriginal<typeof api>()),
  loadAlerts: vi.fn(),
  saveAlerts: vi.fn(),
  turnOffAlerts: vi.fn(),
  addPushDevice: vi.fn(),
  removePushDevice: vi.fn(),
  sendTestAlert: vi.fn()
}));
vi.mock('../../lib/push', async importOriginal => ({
  ...(await importOriginal<typeof push>()),
  isPushEnabled: vi.fn(() => true),
  getPushSupport: vi.fn(),
  currentPushEndpoint: vi.fn(),
  currentPushDevice: vi.fn(),
  subscribeToPush: vi.fn(),
  unsubscribeFromPush: vi.fn()
}));

const device = { endpoint: 'https://push.example/1', p256dh: 'key', auth: 'secret' };
const city = (id: number) => ({ id, name: `City ${id}`, latitude: 50, longitude: 30 });

const settings = (changes: Partial<api.AlertSettings> = {}): api.AlertSettings => ({
  kinds: ['storm', 'wind'],
  quietFrom: '22:00',
  quietTo: '07:00',
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  language: 'en',
  temperatureUnit: 'celsius',
  windUnit: 'ms',
  places: [city(1)],
  ...changes
});

function open(stored: api.AlertSettings | null, { canEdit = true, isHere = true } = {}) {
  const answer = (saved: api.AlertSettings | null) =>
    vi.mocked(api.loadAlerts).mockResolvedValue({
      settings: saved,
      endpoints: saved ? [device.endpoint] : []
    });
  answer(stored);
  // What is saved is what loads next, unless a test says otherwise.
  if (!vi.mocked(api.saveAlerts).getMockImplementation()) {
    vi.mocked(api.saveAlerts).mockImplementation(async saved => void answer(saved));
  }
  vi.mocked(push.currentPushEndpoint).mockResolvedValue(isHere ? device.endpoint : null);
  return renderWithProviders(<AlertsSettings me="user-1" canEdit={canEdit} />);
}

const mainSwitch = () => screen.findByRole('switch', { name: 'Weather warnings' });
const openRow = async (name: RegExp) => {
  await userEvent.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog');
};
const lastSaved = () => vi.mocked(api.saveAlerts).mock.lastCall?.[0];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  // The names of the cities can't be looked up, unless a test says otherwise.
  vi.stubGlobal('fetch', async () => Response.error());
  useUnitsStore.setState({ temperature: 'celsius', windSpeed: 'ms' });
  usePlacesStore.setState({ favorites: [], recents: [] });
  vi.mocked(push.isPushEnabled).mockReturnValue(true);
  vi.mocked(push.getPushSupport).mockReturnValue('ready');
  vi.mocked(push.subscribeToPush).mockResolvedValue(device);
  vi.mocked(push.unsubscribeFromPush).mockResolvedValue();
  vi.mocked(api.saveAlerts).mockReset();
  vi.mocked(api.addPushDevice).mockResolvedValue();
  vi.mocked(api.turnOffAlerts).mockResolvedValue();
});

afterEach(() => vi.unstubAllGlobals());

it.each(LANGUAGES)('has no accessibility violations (%s)', async language => {
  useLanguageStore.setState({ language });
  const { container } = open(settings({ language }), { isHere: false });
  await screen.findAllByRole('button');
  const { violations } = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false } }
  });
  expect(violations.map(violation => violation.id)).toEqual([]);
});

it('turns on with the favorite cities, without rain', async () => {
  usePlacesStore.setState({ favorites: [1, 2, 3, 4, 5, 6].map(city) });
  open(null);
  await userEvent.click(await mainSwitch());
  await waitFor(() => expect(api.addPushDevice).toHaveBeenCalledWith(device));
  expect(lastSaved()).toEqual(
    settings({
      kinds: ['storm', 'wind', 'heat', 'frost'],
      places: [1, 2, 3, 4, 5].map(city)
    })
  );
});

it('says where to allow blocked notifications, and saves nothing', async () => {
  vi.mocked(push.subscribeToPush).mockImplementation(() => {
    vi.mocked(push.getPushSupport).mockReturnValue('blocked');
    return Promise.reject(new push.PushRefusedError());
  });
  open(null);
  await userEvent.click(await mainSwitch());
  expect(await screen.findByText(/Notifications for this site are blocked/)).toBeVisible();
  expect(api.saveAlerts).not.toHaveBeenCalled();
  expect(screen.queryByRole('switch')).toBeNull();

  // Allowed in the browser settings, and back.
  vi.mocked(push.getPushSupport).mockReturnValue('ready');
  fireEvent.focus(window);
  expect(await mainSwitch()).not.toBeChecked();
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

it('says nothing when the question was only closed', async () => {
  vi.mocked(push.subscribeToPush).mockRejectedValue(new push.PushRefusedError());
  open(null);
  await userEvent.click(await mainSwitch());
  await waitFor(() => expect(screen.getByRole('switch')).not.toBeChecked());
  expect(screen.getByRole('status')).toBeEmptyDOMElement();
});

it('turns off', async () => {
  open(settings());
  await userEvent.click(await mainSwitch());
  await waitFor(() => expect(push.unsubscribeFromPush).toHaveBeenCalled());
  expect(api.turnOffAlerts).toHaveBeenCalledWith('user-1');
});

it('saves each choice at once', async () => {
  open(settings());
  const dialog = await openRow(/What about/);
  await userEvent.click(within(dialog).getByRole('switch', { name: /Rain/ }));
  await userEvent.click(within(dialog).getByRole('switch', { name: /Storm/ }));
  await waitFor(() => expect(lastSaved()?.kinds).toEqual(['wind', 'rain']));
  expect(screen.getByRole('button', { name: /What about/, hidden: true })).toHaveTextContent(
    'Strong wind, rain'
  );
});

it('takes back a choice that was not saved', async () => {
  vi.mocked(api.saveAlerts).mockRejectedValue(new api.AlertsError(500, 'down'));
  open(settings());
  const dialog = await openRow(/What about/);
  const rain = within(dialog).getByRole('switch', { name: /Rain/ });
  await userEvent.click(rain);
  await waitFor(() => expect(rain).not.toBeChecked());
  // In the window itself: the card is behind it.
  expect(await within(dialog).findByText(/That didn't work/)).toBeInTheDocument();
});

it('keeps a later choice when an earlier one was not saved', async () => {
  let fail: (error: Error) => void = () => {};
  vi.mocked(api.saveAlerts).mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
  open(settings());
  const dialog = await openRow(/What about/);
  await userEvent.click(within(dialog).getByRole('switch', { name: /Rain/ }));
  await userEvent.click(within(dialog).getByRole('switch', { name: /Storm/ }));
  await waitFor(() => expect(api.saveAlerts).toHaveBeenCalledTimes(1));
  fail(new api.AlertsError(500, 'down'));
  await waitFor(() => expect(api.saveAlerts).toHaveBeenCalledTimes(2));
  expect(lastSaved()?.kinds).toEqual(['wind']);
});

it('changes only what was chosen here, not what another device has saved', async () => {
  open(settings());
  const dialog = await openRow(/What about/);
  vi.mocked(api.loadAlerts).mockResolvedValue({
    settings: settings({ places: [city(2)], kinds: ['heat'] }),
    endpoints: [device.endpoint]
  });
  await userEvent.click(within(dialog).getByRole('switch', { name: /Rain/ }));
  await waitFor(() => expect(lastSaved()).toMatchObject({ kinds: ['heat', 'rain'] }));
  expect(lastSaved()?.places).toEqual([city(2)]);
});

it('puts a time that was not saved back', async () => {
  vi.mocked(api.saveAlerts).mockRejectedValue(new api.AlertsError(500, 'down'));
  open(settings());
  const dialog = await openRow(/Do not disturb/);
  fireEvent.change(within(dialog).getByLabelText('From'), { target: { value: '20:00' } });
  await within(dialog).findByText(/That didn't work/);
  expect(within(dialog).getByLabelText('From')).toHaveValue('22:00');
});

it('allows five cities and keeps one turned off in the list', async () => {
  usePlacesStore.setState({ favorites: [city(6)] });
  open(settings({ places: [1, 2, 3, 4, 5].map(city) }));
  const dialog = await openRow(/Cities/);
  expect(within(dialog).getByRole('switch', { name: 'City 6' })).toBeDisabled();
  expect(within(dialog).queryByRole('searchbox')).toBeNull();
  await userEvent.click(within(dialog).getByRole('switch', { name: 'City 1' }));
  expect(within(dialog).getByRole('switch', { name: 'City 1' })).not.toBeChecked();
  expect(within(dialog).getByRole('switch', { name: 'City 6' })).toBeEnabled();
  await waitFor(() => expect(lastSaved()?.places).toHaveLength(4));
  // Crossing the limit keeps the focus where it is.
  const sixth = within(dialog).getByRole('switch', { name: 'City 6' });
  await userEvent.click(sixth);
  await waitFor(() => expect(within(dialog).queryByRole('searchbox')).toBeNull());
  expect(sixth).toHaveFocus();
});

it('deletes a city for good, and brings it back from the search', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ results: [{ id: 1, name: 'City 1', latitude: 50, longitude: 30 }] })
  );
  usePlacesStore.setState({ favorites: [city(1), city(2)] });
  open(settings({ places: [1, 3].map(city) }));
  let dialog = await openRow(/Cities/);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete City 1' }));
  expect(within(dialog).queryByRole('switch', { name: 'City 1' })).toBeNull();
  // The next city has the focus, not the page behind the window.
  expect(within(dialog).getByRole('switch', { name: 'City 2' })).toHaveFocus();
  await waitFor(() => expect(lastSaved()?.places).toEqual([city(3)]));
  // One that was off has nothing to save.
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete City 2' }));
  expect(api.saveAlerts).toHaveBeenCalledOnce();
  expect(usePlacesStore.getState().favorites).toHaveLength(2);

  vi.mocked(api.loadAlerts).mockResolvedValue({
    settings: settings({ places: [city(3)] }),
    endpoints: [device.endpoint]
  });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  dialog = await openRow(/Cities/);
  expect(within(dialog).getAllByRole('switch')).toHaveLength(1);

  await userEvent.type(within(dialog).getByRole('searchbox'), 'City 1');
  await userEvent.click(await within(dialog).findByRole('button', { name: /^City 1/ }));
  expect(await within(dialog).findByRole('switch', { name: 'City 1' })).toBeInTheDocument();
  expect(hiddenAlertCities()).toEqual([2]);
});

it('brings back a city whose deletion was not saved', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(api.saveAlerts).mockRejectedValue(new Error('offline'));
  open(settings({ places: [1, 3].map(city) }));
  const dialog = await openRow(/Cities/);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete City 1' }));
  expect(await within(dialog).findByText(/That didn't work/)).toBeVisible();
  const back = within(dialog).getByRole('switch', { name: 'City 1' });
  expect(back).toBeChecked();
  // Turned off, it is like any other city that is off: still in the list.
  vi.mocked(api.saveAlerts).mockResolvedValue();
  vi.mocked(api.loadAlerts).mockResolvedValue({
    settings: settings({ places: [city(3)] }),
    endpoints: [device.endpoint]
  });
  await userEvent.click(back);
  expect(within(dialog).getByRole('switch', { name: 'City 1' })).not.toBeChecked();
  expect(hiddenAlertCities()).toEqual([]);
});

it('keeps a city from another device in the list when it is turned off', async () => {
  open(settings({ places: [city(1)] }));
  const dialog = await openRow(/Cities/);
  vi.mocked(api.loadAlerts).mockResolvedValue({
    settings: settings({ places: [1, 2].map(city) }),
    endpoints: [device.endpoint]
  });
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  const added = await within(dialog).findByRole('switch', { name: 'City 2' });
  vi.mocked(api.loadAlerts).mockResolvedValue({
    settings: settings({ places: [city(1)] }),
    endpoints: [device.endpoint]
  });
  await userEvent.click(added);
  await waitFor(() => expect(lastSaved()?.places).toEqual([city(1)]));
  expect(within(dialog).getByRole('switch', { name: 'City 2' })).not.toBeChecked();
  focusManager.setFocused(undefined);
});

it('forgets a deletion that was not saved when the warnings are turned off', async () => {
  saveHiddenAlertCities([1, 2]);
  open(settings({ places: [city(1)] }));
  await userEvent.click(await mainSwitch());
  await waitFor(() => expect(api.turnOffAlerts).toHaveBeenCalled());
  expect(hiddenAlertCities()).toEqual([2]);
});

it('passes the focus over a city that cannot be turned on', async () => {
  usePlacesStore.setState({ recents: [city(6)] });
  open(settings({ places: [1, 2, 3, 4, 5].map(city) }));
  const dialog = await openRow(/Cities/);
  within(dialog).getByRole('button', { name: 'Delete City 5' }).focus();
  await userEvent.keyboard('{Enter}');
  expect(within(dialog).getByRole('switch', { name: 'City 4' })).toHaveFocus();
});

it('turns on again without the favorite cities deleted before', async () => {
  usePlacesStore.setState({ favorites: [city(1), city(2)] });
  saveHiddenAlertCities([1]);
  open(null);
  await userEvent.click(await mainSwitch());
  await waitFor(() => expect(lastSaved()?.places).toEqual([city(2)]));
});

it('keeps the focus in the window after the last city was picked from the search', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ results: [{ id: 9, name: 'Odesa', latitude: 46, longitude: 30 }] })
  );
  open(settings({ places: [1, 2, 3, 4].map(city) }));
  const dialog = await openRow(/Cities/);
  await userEvent.type(within(dialog).getByRole('searchbox'), 'Odesa');
  await userEvent.click(await within(dialog).findByRole('button', { name: /Odesa/ }));
  await waitFor(() => expect(within(dialog).queryByRole('searchbox')).toBeNull());
  expect(document.activeElement).not.toBe(document.body);
  expect(dialog).toContainElement(document.activeElement as HTMLElement);
});

it('offers no cities of the last search when the new one has no connection', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ results: [{ id: 9, name: 'Odesa', latitude: 46, longitude: 30 }] })
  );
  open(settings());
  const dialog = await openRow(/Cities/);
  const search = within(dialog).getByRole('searchbox');
  await userEvent.type(search, 'Odesa');
  await within(dialog).findByRole('button', { name: /Odesa/ });
  onlineManager.setOnline(false);
  await userEvent.clear(search);
  await userEvent.type(search, 'Lviv');
  await waitFor(() => expect(within(dialog).queryByRole('button', { name: /Odesa/ })).toBeNull());
  expect(within(dialog).getByText(/Search is not answering|not responding/i)).toBeInTheDocument();
  onlineManager.setOnline(true);
});

it('connects another browser without changing the settings', async () => {
  open(settings(), { isHere: false });
  await userEvent.click(await screen.findByRole('button', { name: 'Turn on here' }));
  await waitFor(() => expect(api.addPushDevice).toHaveBeenCalledWith(device));
  expect(api.saveAlerts).not.toHaveBeenCalled();
});

it('sends a test notification to this browser, and says when it failed', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(api.sendTestAlert).mockResolvedValueOnce();
  vi.mocked(push.currentPushDevice).mockResolvedValue(device);
  open(settings());
  const test = await screen.findByRole('button', { name: 'Send a test notification' });
  await userEvent.click(test);
  expect(await screen.findByText(/^Sent\. If nothing appears/)).toBeVisible();
  expect(api.sendTestAlert).toHaveBeenCalledWith(device, 'en');
  vi.mocked(api.sendTestAlert).mockRejectedValueOnce(new api.AlertsError(429, 'too many'));
  await userEvent.click(test);
  expect(await screen.findByText(/^One was sent just now/)).toBeVisible();
  vi.mocked(api.sendTestAlert).mockRejectedValueOnce(new api.AlertsError(502, 'not sent'));
  await userEvent.click(test);
  expect(await screen.findByText(/That didn't work/)).toBeVisible();
});

it('offers to connect again when the address of this browser is dead', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(push.currentPushDevice).mockResolvedValue(device);
  vi.mocked(push.unsubscribeFromPush).mockImplementation(() => {
    vi.mocked(push.currentPushEndpoint).mockResolvedValue(null);
    return Promise.resolve();
  });
  vi.mocked(api.sendTestAlert).mockRejectedValueOnce(new api.AlertsError(410, 'gone'));
  open(settings());
  await userEvent.click(await screen.findByRole('button', { name: 'Send a test notification' }));
  expect(await screen.findByRole('button', { name: 'Turn on here' })).toBeVisible();
  expect(api.removePushDevice).toHaveBeenCalledWith(device.endpoint);
});

it('tries at once without a connection', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(push.currentPushDevice).mockResolvedValue(device);
  vi.mocked(api.sendTestAlert).mockRejectedValueOnce(new TypeError('Failed to fetch'));
  open(settings());
  const test = await screen.findByRole('button', { name: 'Send a test notification' });
  onlineManager.setOnline(false);
  try {
    await userEvent.click(test);
    expect(await screen.findByText(/That didn't work/)).toBeVisible();
  } finally {
    onlineManager.setOnline(true);
  }
});

it('offers no test where the warnings do not come', async () => {
  open(settings(), { isHere: false });
  await screen.findByRole('button', { name: 'Turn on here' });
  expect(screen.queryByRole('button', { name: /test notification/ })).not.toBeInTheDocument();
});

it('lets this browser connect only once the settings are saved', async () => {
  let finish = () => {};
  vi.mocked(api.saveAlerts).mockReturnValueOnce(new Promise<void>(resolve => (finish = resolve)));
  useUnitsStore.setState({ temperature: 'fahrenheit', windSpeed: 'mph' });
  open(settings(), { isHere: false });
  await waitFor(() => expect(api.saveAlerts).toHaveBeenCalled());
  const connect = screen.getByRole('button', { name: 'Turn on here' });
  expect(connect).toBeDisabled();
  finish();
  await waitFor(() => expect(connect).toBeEnabled());
});

it('follows a change of the units', async () => {
  useUnitsStore.setState({ temperature: 'fahrenheit', windSpeed: 'mph' });
  open(settings());
  await waitFor(() =>
    expect(lastSaved()).toMatchObject({ temperatureUnit: 'fahrenheit', windUnit: 'mph' })
  );
  expect(api.saveAlerts).toHaveBeenCalledTimes(1);
});

it('follows the language with the names of the cities, and keeps one it cannot look up', async () => {
  vi.stubGlobal('fetch', async (input: string | URL) =>
    new URL(input).searchParams.get('id') === '1'
      ? Response.json({ id: 1, name: 'Kyiv ', latitude: 50, longitude: 30 })
      : Response.error()
  );
  open(settings({ places: [{ ...city(1), name: 'Київ' }, city(2)] }));
  expect(await screen.findByRole('button', { name: /Cities/ })).toHaveTextContent('Київ, City 2');
  await waitFor(() => expect(lastSaved()?.places).toEqual([{ ...city(1), name: 'Kyiv' }, city(2)]));
  // Settled: loading what was saved asks for nothing more.
  await act(() => new Promise(resolve => setTimeout(resolve, 50)));
  expect(api.saveAlerts).toHaveBeenCalledTimes(1);
});

it('explains the way on an iPhone', async () => {
  vi.mocked(push.getPushSupport).mockReturnValue('install');
  open(null);
  expect(await screen.findByText(/only to the app on the Home Screen/)).toBeVisible();
  expect(screen.queryByRole('switch')).toBeNull();
});

it('lets a suspended person only turn them off', async () => {
  open(settings(), { canEdit: false });
  expect(await mainSwitch()).toBeChecked();
  expect(screen.queryByRole('button')).toBeNull();
});

it('is not there in a build without warnings', () => {
  vi.mocked(push.isPushEnabled).mockReturnValue(false);
  const { container } = open(null);
  expect(container).toBeEmptyDOMElement();
});
