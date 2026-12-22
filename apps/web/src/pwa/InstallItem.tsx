import { useId, useState, type ReactElement } from 'react';
import { Button } from '@skyhood/ui';
import { Icon } from '../components/Icon/Icon';
import { useT } from '../i18n';
import { reportError } from '../lib/monitoring';
import { promptInstall, useInstallWay } from './install';
import { InstallSteps } from './InstallSteps';

/** "Install the app" in the settings, while the app can be installed. */
export function InstallItem(): ReactElement | null {
  const t = useT();
  const stepsId = useId();
  const way = useInstallWay();
  const [areStepsOpen, setAreStepsOpen] = useState(false);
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
      <div id={stepsId} hidden={!areStepsOpen}>
        <InstallSteps />
      </div>
    </div>
  );
}
