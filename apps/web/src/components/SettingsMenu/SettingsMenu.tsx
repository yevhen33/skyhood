import { lazy, Suspense, useState, type ReactElement } from 'react';
import { IconButton, Popover } from '@skyhood/ui';
import { lazyModules } from '../../app/routeModules';
import { useLanguage, useT } from '../../i18n';
import { DESKTOP_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { TEMPERATURE_SYMBOLS } from '../../lib/units';
import { useUnits } from '../../store/unitsStore';
import { Icon } from '../Icon/Icon';

const SettingsPanel = lazy(lazyModules.settingsPanel);
const SettingsSheet = lazy(lazyModules.settingsSheet);

/** The settings button of the header: a popover on desktop, a bottom sheet on phones. */
export function SettingsMenu(): ReactElement {
  const t = useT();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [isSheetOpen, setIsSheetOpen] = useState<boolean>();
  const summary = `°${TEMPERATURE_SYMBOLS[useUnits().temperature]} · ${t.language.short[useLanguage()]}`;

  if (isDesktop) {
    return (
      <Popover
        label={t.settings.title}
        triggerLabel={t.settings.open(summary)}
        align="end"
        trigger={
          <>
            <Icon name="settings" size={18} className="shrink-0" />
            <span className="whitespace-nowrap">{summary}</span>
          </>
        }>
        {/* The height the panel will have, so that it doesn't jump while it loads. */}
        <div className="min-h-131 w-88">
          <Suspense fallback={null}>
            <SettingsPanel />
          </Suspense>
        </div>
      </Popover>
    );
  }

  return (
    <>
      <IconButton label={t.settings.title} onClick={() => setIsSheetOpen(true)}>
        <Icon name="settings" />
      </IconButton>
      <Suspense fallback={null}>
        {/* Stays mounted after the first opening, so that the dialog can return the focus. */}
        {isSheetOpen !== undefined && (
          <SettingsSheet open={isSheetOpen} onClose={() => setIsSheetOpen(false)} />
        )}
      </Suspense>
    </>
  );
}
