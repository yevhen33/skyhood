import { useEffect, useState, type ReactElement } from 'react';
import { Button, Dialog, IconButton } from '@skyhood/ui';
import { Icon } from '../components/Icon/Icon';
import { ToastArea } from '../components/ToastArea/ToastArea';
import { useT } from '../i18n';
import { reportError } from '../lib/monitoring';
import {
  promptInstall,
  rememberInstallOffered,
  shouldOfferInstall,
  useInstallWay
} from './installWay';
import { InstallSteps } from './InstallSteps';

/** The weather comes first. */
const DELAY_MS = 5000;

/** Suggests installing the app, once ever, to people who came back. The settings always have it. */
export default function InstallOffer(): ReactElement | null {
  const t = useT();
  const way = useInstallWay();
  const [canOffer] = useState(() => shouldOfferInstall());
  const [isShown, setIsShown] = useState(false);
  const [areStepsOpen, setAreStepsOpen] = useState(false);
  const isWaiting = canOffer && way !== undefined;

  useEffect(() => {
    if (!isWaiting) return;
    const timer = setTimeout(() => {
      // Another tab may have shown it meanwhile.
      if (!shouldOfferInstall()) return;
      setIsShown(true);
      rememberInstallOffered();
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [isWaiting]);

  const install = () => {
    setIsShown(false);
    if (way === 'steps') setAreStepsOpen(true);
    else {
      promptInstall().catch((error: unknown) => reportError('The install prompt failed', error));
    }
  };

  return (
    <>
      <ToastArea>
        <div role="status" className="flex w-full justify-center">
          {isShown && way && (
            <div className="pointer-events-auto mt-2 flex w-full max-w-120 flex-wrap items-center gap-3 rounded-lg border border-border bg-card py-3 pr-2 pl-4 text-text shadow-popover transition motion-reduce:transition-none starting:translate-y-2 starting:opacity-0">
              <img src="/icon.svg" alt="" width={44} height={44} className="shrink-0" />
              <div className="min-w-32 flex-1">
                <p className="font-medium">{t.install.title}</p>
                <p className="text-sm text-text-secondary">{t.install.text}</p>
              </div>
              <div className="flex items-center gap-1">
                <Button onClick={install}>{t.install.confirm}</Button>
                <IconButton label={t.install.close} onClick={() => setIsShown(false)}>
                  <Icon name="close" size={20} />
                </IconButton>
              </div>
            </div>
          )}
        </div>
      </ToastArea>
      <Dialog
        open={areStepsOpen}
        onClose={() => setAreStepsOpen(false)}
        title={t.install.title}
        closeLabel={t.common.done}>
        <InstallSteps />
      </Dialog>
    </>
  );
}
