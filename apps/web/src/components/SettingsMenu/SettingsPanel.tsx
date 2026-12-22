import type { ReactElement } from 'react';
import { SegmentedControl } from '@skyhood/ui';
import { changeLanguage, useLanguage, useT } from '../../i18n';
import { LANGUAGES, type Language } from '../../i18n/languages';
import { reportError } from '../../lib/monitoring';
import { InstallItem } from '../../pwa/InstallItem';
import { TEMPERATURE_SYMBOLS } from '../../lib/units';
import { useThemeStore, type ThemeMode } from '../../store/themeStore';
import {
  PRECIPITATION_UNITS,
  PRESSURE_UNITS,
  TEMPERATURE_UNITS,
  useUnitsStore,
  WIND_SPEED_UNITS
} from '../../store/unitsStore';

const THEME_MODES: readonly ThemeMode[] = ['light', 'system', 'dark'];

function switchLanguage(language: Language): void {
  // Offline with an uncached chunk the switch can fail; the UI keeps its language.
  changeLanguage(language).catch((error: unknown) =>
    reportError('Failed to load language', error, { language })
  );
}

/** Units, language and theme. Every choice applies at once, so there's nothing to save. */
export default function SettingsPanel(): ReactElement {
  const t = useT();
  const language = useLanguage();
  const theme = useThemeStore(state => state.mode);
  const setTheme = useThemeStore(state => state.setMode);
  const units = useUnitsStore();

  return (
    <div className="grid gap-6 md:gap-4">
      <SegmentedControl
        legend={t.units.temperature}
        value={units.temperature}
        onChange={temperature => units.setUnits({ temperature })}
        options={TEMPERATURE_UNITS.map(unit => ({
          value: unit,
          label: `°${TEMPERATURE_SYMBOLS[unit]}`
        }))}
      />
      <SegmentedControl
        legend={t.units.windSpeed}
        value={units.windSpeed}
        onChange={windSpeed => units.setUnits({ windSpeed })}
        options={WIND_SPEED_UNITS.map(unit => ({
          value: unit,
          label: t.units.windSpeedLabels[unit]
        }))}
      />
      <SegmentedControl
        legend={t.units.precipitation}
        value={units.precipitation}
        onChange={precipitation => units.setUnits({ precipitation })}
        options={PRECIPITATION_UNITS.map(unit => ({
          value: unit,
          label: t.units.precipitationLabels[unit]
        }))}
      />
      <SegmentedControl
        legend={t.units.pressure}
        value={units.pressure}
        onChange={pressure => units.setUnits({ pressure })}
        options={PRESSURE_UNITS.map(unit => ({
          value: unit,
          label: t.units.pressureLabels[unit]
        }))}
      />
      <SegmentedControl
        legend={t.language.groupLabel}
        value={language}
        onChange={switchLanguage}
        // Each option is in its own language, so it can be found in either.
        options={LANGUAGES.map(option => ({
          value: option,
          label: t.language.names[option],
          lang: option
        }))}
      />
      <SegmentedControl
        legend={t.theme.groupLabel}
        value={theme}
        onChange={setTheme}
        options={THEME_MODES.map(mode => ({ value: mode, label: t.theme[mode] }))}
      />
      <InstallItem />
    </div>
  );
}
