import { useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { Button } from '@skyhood/ui';
import { Icon } from '../components/Icon/Icon';
import { useT } from '../i18n';
import { reportError } from '../lib/monitoring';
import { promptInstall, useInstallWay } from './installWay';
import { InstallSteps } from './InstallSteps';

/** "Install the app" in the settings, while the app can be installed. */
export function InstallItem(): ReactElement | null {
  const t = useT();
  const stepsId = useId();
  const way = useInstallWay();
  const [areStepsOpen, setAreStepsOpen] = useState(false);
  const stepsRef = useRef<HTMLDivElement>(null);

  // The button is the last item of the settings, so the steps open below the edge of the sheet.
  useEffect(() => {
    if (!areStepsOpen) return;
    const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stepsRef.current?.scrollIntoView({
      block: 'nearest',
      behavior: isMotionReduced ? 'auto' : 'smooth'
    });
  }, [areStepsOpen]);

  if (!way) return null;

  const button = (
    <Button
      variant="secondary"
      aria-expanded={way === 'steps' ? areStepsOpen : undefined}
      aria-controls={way === 'steps' ? stepsId : undefined}
      onClick={() => {
        if (way === 'steps') setAreStepsOpen(isOpen => !isOpen);
        else {
          promptInstall().catch((error: unknown) =>
            reportError('The install prompt failed', error)
          );
        }
      }}>
      <Icon name="download" size={20} />
      {t.install.action}
    </Button>
  );
  if (way === 'prompt') return button;
  return (
    <div className="grid gap-4">
      {button}
      {/* From `md` up the settings are a popover on the page, where the account's tab bar may be. */}
      <div
        ref={stepsRef}
        id={stepsId}
        hidden={!areStepsOpen}
        className="scroll-mb-[calc(--spacing(6)+env(safe-area-inset-bottom))] md:scroll-mb-24">
        <InstallSteps />
      </div>
    </div>
  );
}
