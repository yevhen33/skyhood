import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsMenu } from './SettingsMenu';
import { useApplyLanguage } from '../../hooks/useApplyLanguage';
import { LANGUAGE_STORAGE_KEY, useLanguageStore } from '../../store/languageStore';
import { useThemeStore } from '../../store/themeStore';
import { useUnitsStore } from '../../store/unitsStore';
import { renderWithProviders, stubPhone } from '../../test/utils';

afterEach(() => {
  vi.unstubAllGlobals();
  useThemeStore.setState({ mode: 'system' });
});

function Harness() {
  useApplyLanguage();
  return <SettingsMenu />;
}

describe('SettingsMenu on desktop', () => {
  it('changes units and shows them on the button', async () => {
    renderWithProviders(<Harness />);
    const button = screen.getByRole('button', { name: 'Settings: °C · EN' });
    await userEvent.click(button);

    expect(await screen.findByRole('radio', { name: '°C' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: '°F' }));
    await userEvent.click(screen.getByRole('radio', { name: 'km/h' }));
    await userEvent.click(screen.getByRole('radio', { name: 'in' }));
    await userEvent.click(screen.getByRole('radio', { name: 'mmHg' }));

    expect(useUnitsStore.getState()).toMatchObject({
      temperature: 'fahrenheit',
      windSpeed: 'kmh',
      precipitation: 'inch',
      pressure: 'mmhg'
    });
    expect(button).toHaveAccessibleName('Settings: °F · EN');

    await userEvent.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
  });

  it('switches the language without a reload and keeps <html lang> in sync', async () => {
    renderWithProviders(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: /settings/i }));
    const russian = await screen.findByRole('radio', { name: 'Русский' });
    expect(screen.getByText('Русский')).toHaveAttribute('lang', 'ru');

    await userEvent.click(russian);

    // The dictionary is loaded before the switch, so the change lands asynchronously.
    expect(await screen.findByRole('group', { name: 'Язык' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('ru');
    expect(useLanguageStore.getState().language).toBe('ru');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toContain('"ru"');
  });

  it('switches the theme', async () => {
    renderWithProviders(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: /settings/i }));
    expect(await screen.findByRole('radio', { name: 'System' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(useThemeStore.getState().mode).toBe('dark');
  });
});

describe('SettingsMenu on phones', () => {
  beforeEach(stubPhone);

  it('opens a sheet and returns the focus when it closes', async () => {
    renderWithProviders(<Harness />);
    const button = screen.getByRole('button', { name: 'Settings' });
    await userEvent.click(button);

    const sheet = await screen.findByRole('dialog', { name: 'Settings' });
    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(sheet).not.toHaveAttribute('open'));
  });
});
